const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function normalizeHex(hex) {
  if (typeof hex !== "string") {
    return "";
  }
  const trimmed = hex.trim().toLowerCase();
  if (!HEX_RE.test(trimmed)) {
    return "";
  }
  if (trimmed.length === 4) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return trimmed;
}

export function hexToRgb(hex) {
  const norm = normalizeHex(hex);
  if (!norm) {
    return null;
  }
  return {
    r: Number.parseInt(norm.slice(1, 3), 16),
    g: Number.parseInt(norm.slice(3, 5), 16),
    b: Number.parseInt(norm.slice(5, 7), 16),
  };
}

function rgbToHex(r, g, b) {
  const clamp = (value) => Math.max(0, Math.min(255, Math.round(value)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("")}`;
}

function colorDistance(a, b) {
  const rgbA = hexToRgb(a);
  const rgbB = hexToRgb(b);
  if (!rgbA || !rgbB) {
    return 0;
  }
  return Math.hypot(rgbA.r - rgbB.r, rgbA.g - rgbB.g, rgbA.b - rgbB.b);
}

export function getLuminance(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) {
    return 0;
  }
  const toLinear = (channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

export function getContrastRatio(hexA, hexB) {
  const lumA = getLuminance(hexA);
  const lumB = getLuminance(hexB);
  const bright = Math.max(lumA, lumB);
  const dark = Math.min(lumA, lumB);
  return (bright + 0.05) / (dark + 0.05);
}

function getSaturation(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) {
    return 0;
  }
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) {
    return 0;
  }
  const l = (max + min) / 2;
  return (max - min) / (1 - Math.abs(2 * l - 1));
}

function extractSvgHexFallback(src) {
  if (typeof src !== "string" || !src.startsWith("data:image/svg+xml")) {
    return [];
  }
  let decoded = src;
  try {
    const commaIndex = src.indexOf(",");
    if (commaIndex !== -1) {
      decoded = decodeURIComponent(src.slice(commaIndex + 1));
    }
  } catch {
    decoded = src;
  }
  const matches = decoded.match(/#[0-9a-fA-F]{3,6}\b/g) || [];
  const counts = new Map();
  for (const match of matches) {
    const hex = normalizeHex(match);
    if (hex) {
      counts.set(hex, (counts.get(hex) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([hex, count]) => ({ hex, count }));
}

function sampleImageOnCanvas(img, maxColors = 6) {
  const maxDim = 96;
  const width = Math.max(1, Math.min(maxDim, img.naturalWidth || img.width || 96));
  const height = Math.max(1, Math.min(maxDim, img.naturalHeight || img.height || 96));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return [];
  }
  ctx.drawImage(img, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);
  const buckets = new Map();

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha < 128) {
      continue;
    }
    const r = Math.min(255, Math.round(data[i] / 24) * 24);
    const g = Math.min(255, Math.round(data[i + 1] / 24) * 24);
    const b = Math.min(255, Math.round(data[i + 2] / 24) * 24);
    const key = `${r},${g},${b}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.rSum += data[i];
      existing.gSum += data[i + 1];
      existing.bSum += data[i + 2];
    } else {
      buckets.set(key, {
        count: 1,
        rSum: data[i],
        gSum: data[i + 1],
        bSum: data[i + 2],
      });
    }
  }

  const ranked = Array.from(buckets.values())
    .sort((a, b) => b.count - a.count)
    .map((bucket) => ({
      hex: rgbToHex(
        bucket.rSum / bucket.count,
        bucket.gSum / bucket.count,
        bucket.bSum / bucket.count,
      ),
      count: bucket.count,
    }));

  const selected = [];
  for (const candidate of ranked) {
    if (selected.every((entry) => colorDistance(entry.hex, candidate.hex) >= 44)) {
      selected.push(candidate);
    }
    if (selected.length >= maxColors) {
      break;
    }
  }
  return selected;
}

function loadHtmlImage(src, useCrossOrigin) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useCrossOrigin) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image load failed"));
    img.src = src;
  });
}

export async function extractColorsFromImageSrc(src, { boardId, itemId } = {}) {
  if (!src) {
    return [];
  }

  const isExternalHttp = src.startsWith("http://") || src.startsWith("https://");

  try {
    const img = await loadHtmlImage(src, isExternalHttp);
    const sampled = sampleImageOnCanvas(img, 6);
    if (sampled.length > 0) {
      return sampled;
    }
  } catch {
    if (isExternalHttp && boardId && itemId) {
      try {
        const proxyUrl = `/api/smart/boards/${boardId}/image-proxy?itemId=${encodeURIComponent(itemId)}`;
        const proxyImg = await loadHtmlImage(proxyUrl, false);
        const sampled = sampleImageOnCanvas(proxyImg, 6);
        if (sampled.length > 0) {
          return sampled;
        }
      } catch {
        return [];
      }
    }
  }

  return extractSvgHexFallback(src);
}

export async function extractColorsFromLocalFile(file) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl, false);
    return sampleImageOnCanvas(img, 6);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function extractBoardPalette(board, { includeSwatches = true } = {}) {
  const items = board?.items || [];
  const colorMap = new Map();
  let extractedImages = 0;
  let failedImages = 0;

  const imageItems = items
    .filter((item) => item.type === "image" && item.src)
    .slice(0, 12);
  for (const item of imageItems) {
    const colors = await extractColorsFromImageSrc(item.src, {
      boardId: board._id,
      itemId: item.id,
    });
    if (colors.length > 0) {
      extractedImages += 1;
      for (const entry of colors) {
        const prev = colorMap.get(entry.hex) || {
          hex: entry.hex,
          score: 0,
          source: "image",
        };
        prev.score += entry.count;
        colorMap.set(entry.hex, prev);
      }
    } else {
      failedImages += 1;
    }
  }

  if (includeSwatches) {
    for (const item of items) {
      if ((item.type === "swatch" || item.type === "note") && item.src) {
        const hex = normalizeHex(item.src);
        if (hex) {
          const prev = colorMap.get(hex) || {
            hex,
            score: 0,
            source: item.type,
          };
          prev.score += 120;
          colorMap.set(hex, prev);
        }
      }
    }
  }

  const sorted = Array.from(colorMap.values()).sort((a, b) => b.score - a.score);
  const merged = [];
  for (const candidate of sorted) {
    if (merged.every((entry) => colorDistance(entry.hex, candidate.hex) >= 34)) {
      merged.push(candidate);
    }
    if (merged.length >= 8) {
      break;
    }
  }

  return {
    palette: merged,
    extractedImages,
    failedImages,
  };
}

export function buildThemeTokens(palette) {
  const colors = palette.map((entry) => entry.hex);
  if (colors.length === 0) {
    return {
      paper: "#f7f3ec",
      surface: "#ffffff",
      ink: "#171412",
      primary: "#ff6b57",
      accent: "#171412",
      muted: "#d8c8b0",
    };
  }

  const byLuminance = [...colors].sort((a, b) => getLuminance(a) - getLuminance(b));
  const lightest = byLuminance[byLuminance.length - 1];
  const darkest = byLuminance[0];

  const paper = getLuminance(lightest) >= 0.7 ? lightest : "#f7f3ec";
  const surface = "#ffffff";
  const ink = getContrastRatio(darkest, paper) >= 4.5 ? darkest : "#171412";

  const chromatic = [...colors]
    .filter((hex) => hex !== paper && hex !== ink)
    .sort((a, b) => getSaturation(b) - getSaturation(a));

  const primary = chromatic[0] || colors[0] || "#ff6b57";
  const accent = chromatic[1] || chromatic[0] || "#ff6b57";
  const muted =
    byLuminance.find((hex) => hex !== paper && hex !== ink && getLuminance(hex) > 0.35) ||
    primary;

  return {
    paper,
    surface,
    ink,
    primary,
    accent,
    muted,
  };
}

export function formatCssVariables(tokens, palette, title = "Moodboard") {
  const lines = [
    `/* Theme generated from ${title} */`,
    ":root {",
    `  --theme-paper: ${tokens.paper};`,
    `  --theme-surface: ${tokens.surface};`,
    `  --theme-ink: ${tokens.ink};`,
    `  --theme-primary: ${tokens.primary};`,
    `  --theme-accent: ${tokens.accent};`,
    `  --theme-muted: ${tokens.muted};`,
  ];

  palette.slice(0, 6).forEach((entry, index) => {
    lines.push(`  --palette-${index + 1}: ${entry.hex};`);
  });

  lines.push("}");
  return lines.join("\n");
}
