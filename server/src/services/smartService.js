import crypto from "node:crypto";
import dns from "node:dns/promises";
import net from "node:net";
import { z } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import { Board } from "../models/Board.js";
import { canReadBoard } from "./boardService.js";
import { sanitizeText } from "./sanitizeService.js";

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const MAX_REDIRECTS = 3;
const IMAGE_TIMEOUT_MS = 6000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const AI_TIMEOUT_MS = 20000;
const OPENAI_MODEL = "gpt-4o-mini";
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const MODEL_NAME_RE = /^[a-zA-Z0-9._-]+$/;
const BOARD_SYSTEM_PROMPT =
  "You design structured moodboards. Reply strictly with JSON matching: { title: string, tags: string[], swatches: [{ hex: string, label: string }], notes: [{ text: string, color: string }], textBlocks: [{ text: string }] }. Use valid 6-digit hex colors, 4-5 swatches, 3-4 concise creative direction notes, and 1-2 short editorial text blocks.";

const NOTE_FALLBACK_COLORS = ["#ffe29a", "#f7f3ec", "#ffcadb", "#d5e3c4", "#c9d6ff"];

const aiResponseSchema = z.object({
  title: z.string().trim().min(1).max(120),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  swatches: z
    .array(
      z.object({
        hex: z.string().trim().regex(HEX_COLOR_RE),
        label: z.string().trim().min(1).max(80),
      }),
    )
    .min(1)
    .max(8),
  notes: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(400),
        color: z.string().trim().regex(HEX_COLOR_RE).optional(),
      }),
    )
    .max(8)
    .default([]),
  textBlocks: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(400),
      }),
    )
    .max(4)
    .default([]),
});

function isPrivateIpv4(ip) {
  const parts = ip.split(".").map((segment) => Number.parseInt(segment, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127) {
    return true;
  }
  if (a === 100 && b >= 64 && b <= 127) {
    return true;
  }
  if (a === 169 && b === 254) {
    return true;
  }
  if (a === 172 && b >= 16 && b <= 31) {
    return true;
  }
  if (a === 192 && b === 0 && (c === 0 || c === 2)) {
    return true;
  }
  if (a === 192 && b === 168) {
    return true;
  }
  if (a === 198 && (b === 18 || b === 19)) {
    return true;
  }
  if (a === 198 && b === 51 && c === 100) {
    return true;
  }
  if (a === 203 && b === 0 && c === 113) {
    return true;
  }
  if (a >= 224) {
    return true;
  }
  return false;
}

function isPrivateIpv6(ip) {
  const normalized = ip.toLowerCase().split("%")[0];
  if (normalized === "::" || normalized === "::1") {
    return true;
  }
  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice(7);
    if (net.isIPv4(mapped)) {
      return isPrivateIpv4(mapped);
    }
    return true;
  }
  const firstHextet = Number.parseInt(normalized.split(":")[0] || "0", 16);
  if ((firstHextet & 0xfe00) === 0xfc00) {
    return true;
  }
  if ((firstHextet & 0xffc0) === 0xfe80) {
    return true;
  }
  if ((firstHextet & 0xff00) === 0xff00) {
    return true;
  }
  return false;
}

function isBlockedIp(ip) {
  const family = net.isIP(ip);
  if (family === 4) {
    return isPrivateIpv4(ip);
  }
  if (family === 6) {
    return isPrivateIpv6(ip);
  }
  return true;
}

function isBlockedHostname(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (!host) {
    return true;
  }
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".arpa")
  );
}

async function validateExternalImageUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new AppError(400, "Invalid image URL");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AppError(400, "Only http and https image URLs are supported");
  }
  if (parsed.username || parsed.password) {
    throw new AppError(400, "Image URLs with credentials are not allowed");
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, "");
  if (isBlockedHostname(hostname)) {
    throw new AppError(400, "Local or private image hosts are not allowed");
  }
  if (net.isIP(hostname)) {
    if (isBlockedIp(hostname)) {
      throw new AppError(400, "Private or reserved IP addresses are not allowed");
    }
    return parsed;
  }
  let addresses;
  try {
    addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new AppError(400, "Unable to resolve image host");
  }
  if (!addresses || addresses.length === 0) {
    throw new AppError(400, "Unable to resolve image host");
  }
  for (const entry of addresses) {
    if (isBlockedIp(entry.address)) {
      throw new AppError(400, "Private or reserved IP addresses are not allowed");
    }
  }
  return parsed;
}

async function readLimitedBytes(response, maxBytes) {
  if (!response.body) {
    return Buffer.alloc(0);
  }
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    if (value) {
      if (total + value.byteLength > maxBytes) {
        await reader.cancel();
        throw new AppError(413, "Image exceeds maximum allowed size");
      }
      chunks.push(Buffer.from(value));
      total += value.byteLength;
    }
  }

  return Buffer.concat(chunks);
}

function normalizeHex(hex) {
  const trimmed = hex.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return trimmed;
}

function buildGeneratedItems(parsed) {
  const items = [];
  let z = 1;

  parsed.textBlocks.forEach((block, index) => {
    items.push({
      id: `item-${Date.now()}-${z}-${crypto.randomBytes(3).toString("hex")}`,
      type: "text",
      src: "",
      text: sanitizeText(block.text).slice(0, 400),
      x: 40 + index * 320,
      y: 40,
      width: 290,
      height: 120,
      rotation: 0,
      z: z++,
    });
  });

  parsed.swatches.forEach((swatch, index) => {
    items.push({
      id: `item-${Date.now()}-${z}-${crypto.randomBytes(3).toString("hex")}`,
      type: "swatch",
      src: normalizeHex(swatch.hex),
      text: sanitizeText(swatch.label).slice(0, 80),
      x: 40 + (index % 4) * 185,
      y: 190,
      width: 160,
      height: 160,
      rotation: index % 2 === 0 ? -1 : 1,
      z: z++,
    });
  });

  parsed.notes.forEach((note, index) => {
    const noteColor = note.color
      ? normalizeHex(note.color)
      : NOTE_FALLBACK_COLORS[index % NOTE_FALLBACK_COLORS.length];
    items.push({
      id: `item-${Date.now()}-${z}-${crypto.randomBytes(3).toString("hex")}`,
      type: "note",
      src: noteColor,
      text: sanitizeText(note.text).slice(0, 400),
      x: 40 + (index % 3) * 255,
      y: 385 + Math.floor(index / 3) * 175,
      width: 230,
      height: 150,
      rotation: index % 2 === 0 ? 1 : -1,
      z: z++,
    });
  });

  return items;
}

export function getSmartStatus() {
  const geminiConfigured = Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 0);
  const openaiConfigured = Boolean(env.OPENAI_API_KEY && env.OPENAI_API_KEY.trim().length > 0);
  const aiConfigured = geminiConfigured || openaiConfigured;
  const provider = geminiConfigured ? "gemini" : openaiConfigured ? "openai" : null;
  return {
    aiConfigured,
    provider,
    message: aiConfigured
      ? "AI board generator is ready."
      : "No AI API key is configured on the server. Set GEMINI_API_KEY (or OPENAI_API_KEY) in server/.env to enable AI generation.",
  };
}

export async function listAccessibleBoardsForTheme(userId) {
  const boards = await Board.find({
    $or: [{ ownerId: userId }, { "members.userId": userId }],
  })
    .sort({ updatedAt: -1 })
    .select("title category visibility items updatedAt")
    .lean();

  return boards.map((board) => {
    const items = board.items || [];
    return {
      _id: String(board._id),
      title: board.title,
      category: board.category,
      visibility: board.visibility,
      itemsCount: items.length,
      imageCount: items.filter((item) => item.type === "image" && item.src).length,
      swatchCount: items.filter((item) => item.type === "swatch" && item.src).length,
      updatedAt: board.updatedAt,
    };
  });
}

export async function getBoardThemeSource(boardId, userId) {
  const board = await Board.findById(boardId).lean();
  if (!board) {
    throw new AppError(404, "Board not found");
  }
  if (!canReadBoard(board, userId)) {
    throw new AppError(403, "You do not have access to this board");
  }

  return {
    _id: String(board._id),
    title: board.title,
    category: board.category,
    visibility: board.visibility,
    items: board.items || [],
  };
}

export async function fetchAuthorizedBoardImage(boardId, itemId, userId) {
  const board = await Board.findById(boardId).select("ownerId members visibility items").lean();
  if (!board) {
    throw new AppError(404, "Board not found");
  }
  if (!canReadBoard(board, userId)) {
    throw new AppError(403, "You do not have access to this board");
  }

  const item = (board.items || []).find((entry) => entry.id === itemId && entry.type === "image");
  if (!item || !item.src) {
    throw new AppError(404, "Board image item not found");
  }

  let currentUrl = await validateExternalImageUrl(item.src);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), IMAGE_TIMEOUT_MS);

  try {
    let response = null;
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
      response = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "MoodboardPaletteExtractor/1.0",
          Accept: "image/png,image/jpeg,image/webp,image/gif",
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location || redirects === MAX_REDIRECTS) {
          throw new AppError(422, "Unable to follow image redirect");
        }
        const nextHref = new URL(location, currentUrl).toString();
        currentUrl = await validateExternalImageUrl(nextHref);
        continue;
      }
      break;
    }

    if (!response || !response.ok) {
      throw new AppError(422, "Could not fetch board image for palette extraction");
    }

    const contentType = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const allowedTypes = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"]);
    if (!allowedTypes.has(contentType)) {
      throw new AppError(422, "Target resource is not a supported raster image");
    }

    const buffer = await readLimitedBytes(response, MAX_IMAGE_BYTES);
    return {
      buffer,
      contentType: contentType === "image/jpg" ? "image/jpeg" : contentType,
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    if (err?.name === "AbortError") {
      throw new AppError(504, "Timed out while loading board image");
    }
    throw new AppError(422, "Unable to load remote board image");
  } finally {
    clearTimeout(timer);
  }
}

function redactSecrets(text) {
  if (typeof text !== "string") {
    return "";
  }
  return text
    .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
    .replace(/sk-[A-Za-z0-9_-]{8,}/g, "[REDACTED]")
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED]")
    .replace(/([?&]key=)[^&\s]+/gi, "$1[REDACTED]");
}

async function extractProviderError(response) {
  let rawText = "";
  try {
    rawText = await response.text();
  } catch {
    rawText = "";
  }
  if (!rawText) {
    return { code: null, message: response.statusText || "Empty error body" };
  }
  try {
    const parsed = JSON.parse(rawText);
    const err = parsed?.error || {};
    const code =
      typeof err.code === "string"
        ? err.code
        : typeof err.status === "string"
          ? err.status
          : typeof err.code === "number"
            ? String(err.code)
            : null;
    return {
      code,
      message: redactSecrets(
        typeof err.message === "string" ? err.message : rawText.slice(0, 300),
      ),
    };
  } catch {
    return {
      code: null,
      message: redactSecrets(rawText.slice(0, 300)),
    };
  }
}

function isRateLimitError(status, code, message) {
  if (status === 429) {
    return true;
  }
  const normalizedCode = (code || "").toLowerCase();
  if (
    normalizedCode === "resource_exhausted" ||
    normalizedCode === "rate_limit_exceeded" ||
    normalizedCode === "insufficient_quota" ||
    normalizedCode === "quota_exceeded"
  ) {
    return true;
  }
  return /rate limit|quota|resource exhausted/i.test(message || "");
}

function isModelError(status, code, message) {
  if (status === 404) {
    return true;
  }
  const normalizedCode = (code || "").toLowerCase();
  if (normalizedCode === "not_found" || normalizedCode === "model_not_found") {
    return true;
  }
  return /model.*(not found|not supported|deprecated|unavailable|no longer available)/i.test(
    message || "",
  );
}

function resolveGeminiModel() {
  const configured = env.GEMINI_MODEL ? env.GEMINI_MODEL.trim() : "";
  if (configured && MODEL_NAME_RE.test(configured)) {
    return configured;
  }
  return DEFAULT_GEMINI_MODEL;
}

function buildFallbackResponse(message) {
  return {
    available: false,
    fallback: true,
    message,
    board: null,
  };
}

async function requestGeminiBoard(apiKey, model, category, cleanPrompt, signal) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      signal,
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: BOARD_SYSTEM_PROMPT }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: `Category: ${category}. Prompt: ${cleanPrompt}` }],
          },
        ],
        generationConfig: {
          temperature: 0.7,
          responseMimeType: "application/json",
        },
      }),
    },
  );

  if (!response.ok) {
    const providerError = await extractProviderError(response);
    return {
      ok: false,
      status: response.status,
      code: providerError.code,
      message: providerError.message,
    };
  }

  const completion = await response.json();
  const rawContent = completion?.candidates?.[0]?.content?.parts?.[0]?.text;
  return {
    ok: true,
    rawContent,
    finishReason: completion?.candidates?.[0]?.finishReason || null,
  };
}

async function requestOpenAiBoard(apiKey, category, cleanPrompt, signal) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      temperature: 0.7,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: BOARD_SYSTEM_PROMPT,
        },
        {
          role: "user",
          content: `Category: ${category}. Prompt: ${cleanPrompt}`,
        },
      ],
    }),
  });

  if (!response.ok) {
    const providerError = await extractProviderError(response);
    return {
      ok: false,
      status: response.status,
      code: providerError.code,
      message: providerError.message,
    };
  }

  const completion = await response.json();
  const rawContent = completion?.choices?.[0]?.message?.content;
  return {
    ok: true,
    rawContent,
    finishReason: completion?.choices?.[0]?.finish_reason || null,
  };
}

export async function generateAiBoard(userId, payload) {
  const geminiKey = env.GEMINI_API_KEY ? env.GEMINI_API_KEY.trim() : "";
  const openaiKey = env.OPENAI_API_KEY ? env.OPENAI_API_KEY.trim() : "";
  const provider = geminiKey ? "gemini" : openaiKey ? "openai" : null;
  const geminiModel = resolveGeminiModel();
  const model =
    provider === "gemini" ? geminiModel : provider === "openai" ? OPENAI_MODEL : null;

  console.info("[smart:ai] generateAiBoard invoked", {
    provider,
    hasGeminiKey: Boolean(geminiKey),
    hasOpenAiKey: Boolean(openaiKey),
    model,
    category: payload.category,
  });

  if (!provider) {
    return buildFallbackResponse(
      "AI board generation is unavailable because no GEMINI_API_KEY or OPENAI_API_KEY is configured on the server. Add GEMINI_API_KEY to server/.env to enable AI generation, or start a blank board in the editor.",
    );
  }

  const cleanPrompt = sanitizeText(payload.prompt).slice(0, 500);
  if (!cleanPrompt) {
    throw new AppError(400, "Please enter a prompt describing your moodboard");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const providerResult =
      provider === "gemini"
        ? await requestGeminiBoard(
            geminiKey,
            geminiModel,
            payload.category,
            cleanPrompt,
            controller.signal,
          )
        : await requestOpenAiBoard(openaiKey, payload.category, cleanPrompt, controller.signal);

    if (!providerResult.ok) {
      console.error("[smart:ai] Provider HTTP error", {
        status: providerResult.status,
        code: providerResult.code,
        message: providerResult.message,
      });

      if (
        isRateLimitError(
          providerResult.status,
          providerResult.code,
          providerResult.message,
        )
      ) {
        return buildFallbackResponse(
          "AI board generation is temporarily unavailable because the provider rate limit was reached. Please try again shortly, or start a blank board in the editor.",
        );
      }

      if (
        isModelError(
          providerResult.status,
          providerResult.code,
          providerResult.message,
        )
      ) {
        return buildFallbackResponse(
          "AI board generation is unavailable because the configured AI model is not accessible for this API key. Update GEMINI_MODEL in server/.env, or start a blank board in the editor.",
        );
      }

      return buildFallbackResponse(
        "AI board generation is unavailable right now because the provider rejected the request. Check the server logs for details, or start a blank board in the editor.",
      );
    }

    const rawContent = providerResult.rawContent;
    if (!rawContent || typeof rawContent !== "string") {
      console.error("[smart:ai] Provider returned empty completion content", {
        status: 200,
        code: "empty_response",
        message: `Empty content (finishReason: ${providerResult.finishReason || "unknown"})`,
      });
      return buildFallbackResponse(
        "AI board generation returned an empty response. Please try another prompt, or start a blank board in the editor.",
      );
    }

    let parsedJson;
    try {
      parsedJson = JSON.parse(rawContent);
    } catch {
      console.error("[smart:ai] Provider returned non-JSON content", {
        status: 200,
        code: "invalid_json",
        message: "Provider returned non-JSON content",
      });
      return buildFallbackResponse(
        "AI board generation returned an unexpected format. Please try again, or start a blank board in the editor.",
      );
    }

    const validated = aiResponseSchema.safeParse(parsedJson);
    if (!validated.success) {
      console.error("[smart:ai] Provider JSON failed schema validation", {
        status: 200,
        code: "invalid_schema",
        message: validated.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; "),
      });
      return buildFallbackResponse(
        "AI board generation returned an incomplete board structure. Please try again, or start a blank board in the editor.",
      );
    }

    const title = sanitizeText(validated.data.title).slice(0, 120) || "AI Moodboard";
    const uniqueTags = Array.from(
      new Set(
        validated.data.tags
          .map((tag) => sanitizeText(tag).toLowerCase().slice(0, 40))
          .filter(Boolean),
      ),
    ).slice(0, 10);

    const items = buildGeneratedItems(validated.data);

    const board = await Board.create({
      title,
      category: payload.category,
      ownerId: userId,
      visibility: payload.visibility || "private",
      members: [{ userId, role: "owner" }],
      tags: uniqueTags,
      items,
    });

    return {
      available: true,
      fallback: false,
      message: "Board generated and saved to your workspace.",
      board: {
        ...board.toJSON(),
        myRole: "owner",
      },
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    if (err?.name === "AbortError") {
      console.error("[smart:ai] Provider request timed out", {
        status: 504,
        code: "timeout",
        message: `Request timed out after ${AI_TIMEOUT_MS}ms`,
      });
      return buildFallbackResponse(
        "AI board generation timed out while waiting for the provider. Please try again shortly, or start a blank board in the editor.",
      );
    }
    console.error("[smart:ai] Request failed before provider response", {
      status: 502,
      code: err?.code || err?.cause?.code || err?.name || "fetch_error",
      message: redactSecrets(String(err?.message || "Unknown error")),
    });
    return buildFallbackResponse(
      "Unable to reach the AI board generator right now. Please try again shortly, or start a blank board in the editor.",
    );
  } finally {
    clearTimeout(timer);
  }
}
