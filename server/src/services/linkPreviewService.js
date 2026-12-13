import dns from "node:dns/promises";
import net from "node:net";
import { AppError } from "../middleware/errorHandler.js";
import { sanitizeText } from "./sanitizeService.js";

const MAX_REDIRECTS = 3;
const REQUEST_TIMEOUT_MS = 5000;
const MAX_HTML_BYTES = 512 * 1024;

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
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".arpa")
  ) {
    return true;
  }
  return false;
}

async function validateExternalUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new AppError(400, "Please enter a valid URL");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AppError(400, "Only http and https URLs are supported");
  }

  if (parsed.username || parsed.password) {
    throw new AppError(400, "URLs with embedded credentials are not allowed");
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, "");
  if (isBlockedHostname(hostname)) {
    throw new AppError(400, "Local or private hosts are not allowed");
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
    throw new AppError(400, "Unable to resolve link host");
  }

  if (!addresses || addresses.length === 0) {
    throw new AppError(400, "Unable to resolve link host");
  }

  for (const entry of addresses) {
    if (isBlockedIp(entry.address)) {
      throw new AppError(400, "Private or reserved IP addresses are not allowed");
    }
  }

  return parsed;
}

function decodeHtmlEntities(input) {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ");
}

function extractMetaContent(html, key) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']*)["'][^>]*>`,
      "i",
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escaped}["'][^>]*>`,
      "i",
    ),
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) {
      return sanitizeText(decodeHtmlEntities(match[1]));
    }
  }

  return "";
}

function extractTitle(html) {
  const ogTitle = extractMetaContent(html, "og:title");
  if (ogTitle) {
    return ogTitle;
  }
  const twitterTitle = extractMetaContent(html, "twitter:title");
  if (twitterTitle) {
    return twitterTitle;
  }
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (match?.[1]) {
    return sanitizeText(decodeHtmlEntities(match[1]));
  }
  return "";
}

function resolvePreviewImage(rawImage, baseUrl) {
  if (!rawImage) {
    return "";
  }
  try {
    const resolved = new URL(rawImage, baseUrl);
    if (resolved.protocol === "http:" || resolved.protocol === "https:") {
      return resolved.toString();
    }
    return "";
  } catch {
    return "";
  }
}

async function readLimitedText(response, maxBytes) {
  if (!response.body) {
    return "";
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
      const remaining = maxBytes - total;
      if (remaining <= 0) {
        await reader.cancel();
        break;
      }
      if (value.byteLength > remaining) {
        chunks.push(value.subarray(0, remaining));
        await reader.cancel();
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  }

  const combined = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
  return combined.toString("utf8");
}

export async function fetchLinkPreview(rawUrl) {
  let currentUrl = await validateExternalUrl(rawUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    let response = null;
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
      response = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "MoodboardLinkPreview/1.0",
          Accept: "text/html,application/xhtml+xml",
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) {
          throw new AppError(422, "Link returned an empty redirect");
        }
        if (redirects === MAX_REDIRECTS) {
          throw new AppError(422, "Too many redirects while fetching link preview");
        }
        const nextHref = new URL(location, currentUrl).toString();
        currentUrl = await validateExternalUrl(nextHref);
        continue;
      }

      break;
    }

    if (!response || !response.ok) {
      throw new AppError(422, "Could not fetch preview from the target URL");
    }

    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    const fallbackTitle = sanitizeText(currentUrl.hostname);

    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return {
        url: currentUrl.toString(),
        title: fallbackTitle,
        description: "",
        image: "",
        siteName: fallbackTitle,
      };
    }

    const html = await readLimitedText(response, MAX_HTML_BYTES);
    const title = extractTitle(html) || fallbackTitle;
    const description =
      extractMetaContent(html, "og:description") ||
      extractMetaContent(html, "description");
    const rawImage =
      extractMetaContent(html, "og:image") || extractMetaContent(html, "twitter:image");
    const siteName =
      extractMetaContent(html, "og:site_name") || sanitizeText(currentUrl.hostname);

    return {
      url: currentUrl.toString(),
      title: title.slice(0, 160),
      description: description.slice(0, 300),
      image: resolvePreviewImage(rawImage, currentUrl),
      siteName: siteName.slice(0, 80),
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    if (err?.name === "AbortError") {
      throw new AppError(504, "Link preview request timed out");
    }
    throw new AppError(422, "Unable to load link preview");
  } finally {
    clearTimeout(timer);
  }
}
