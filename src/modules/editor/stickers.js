function svgToDataUrl(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

function buildStarburstSvg() {
  const points = [];
  const total = 24;
  for (let i = 0; i < total; i += 1) {
    const angle = (i * Math.PI * 2) / total - Math.PI / 2;
    const radius = i % 2 === 0 ? 54 : 38;
    const x = (60 + Math.cos(angle) * radius).toFixed(1);
    const y = (60 + Math.sin(angle) * radius).toFixed(1);
    points.push(`${x},${y}`);
  }
  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="140" height="140">
  <polygon points="${points.join(" ")}" fill="#ff6b57" stroke="#171412" stroke-width="4" stroke-linejoin="round" />
  <circle cx="60" cy="60" r="22" fill="#f7f3ec" stroke="#171412" stroke-width="3" />
  <circle cx="60" cy="60" r="8" fill="#171412" />
</svg>`;
}

export const BUILTIN_STICKERS = [
  {
    id: "sticker-starburst",
    label: "Starburst Badge",
    src: svgToDataUrl(buildStarburstSvg()),
  },
  {
    id: "sticker-sparkles",
    label: "Sparkle Trio",
    src: svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="140" height="140">
  <path d="M52 12 L60 40 L88 48 L60 56 L52 84 L44 56 L16 48 L44 40 Z" fill="#ffe29a" stroke="#171412" stroke-width="4" stroke-linejoin="round" />
  <path d="M90 66 L94 78 L106 82 L94 86 L90 98 L86 86 L74 82 L86 78 Z" fill="#ff6b57" stroke="#171412" stroke-width="3" stroke-linejoin="round" />
  <path d="M28 78 L31 87 L40 90 L31 93 L28 102 L25 93 L16 90 L25 87 Z" fill="#c9d6ff" stroke="#171412" stroke-width="3" stroke-linejoin="round" />
</svg>`),
  },
  {
    id: "sticker-bloom",
    label: "Sunny Bloom",
    src: svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="140" height="140">
  <circle cx="60" cy="28" r="18" fill="#ffcadb" stroke="#171412" stroke-width="3.5" />
  <circle cx="90" cy="50" r="18" fill="#ffcadb" stroke="#171412" stroke-width="3.5" />
  <circle cx="79" cy="86" r="18" fill="#ffcadb" stroke="#171412" stroke-width="3.5" />
  <circle cx="41" cy="86" r="18" fill="#ffcadb" stroke="#171412" stroke-width="3.5" />
  <circle cx="30" cy="50" r="18" fill="#ffcadb" stroke="#171412" stroke-width="3.5" />
  <circle cx="60" cy="60" r="19" fill="#ffe29a" stroke="#171412" stroke-width="3.5" />
  <circle cx="53" cy="57" r="2.5" fill="#171412" />
  <circle cx="67" cy="57" r="2.5" fill="#171412" />
  <path d="M53 65 Q60 72 67 65" fill="none" stroke="#171412" stroke-width="3" stroke-linecap="round" />
</svg>`),
  },
  {
    id: "sticker-tape",
    label: "Washi Tape",
    src: svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80" width="140" height="80">
  <polygon points="10,16 130,16 124,26 130,36 124,46 130,56 124,64 10,64 16,54 10,44 16,34 10,24" fill="#d8c8b0" fill-opacity="0.92" stroke="#171412" stroke-width="3" stroke-linejoin="round" />
  <line x1="26" y1="26" x2="114" y2="26" stroke="#f7f3ec" stroke-width="3" stroke-dasharray="6 6" />
  <line x1="26" y1="54" x2="114" y2="54" stroke="#f7f3ec" stroke-width="3" stroke-dasharray="6 6" />
</svg>`),
  },
  {
    id: "sticker-heart",
    label: "Heart Sticker",
    src: svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="140" height="140">
  <path d="M60 100 C24 76 12 52 18 33 C24 15 47 14 60 30 C73 14 96 15 102 33 C108 52 96 76 60 100 Z" fill="#f7f3ec" stroke="#171412" stroke-width="4" stroke-linejoin="round" />
  <path d="M60 88 C33 69 24 51 29 37 C33 25 49 24 60 38 C71 24 87 25 91 37 C96 51 87 69 60 88 Z" fill="#ff6b57" stroke="#171412" stroke-width="3" stroke-linejoin="round" />
</svg>`),
  },
  {
    id: "sticker-rainbow",
    label: "Studio Arch",
    src: svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100" width="140" height="116">
  <path d="M12 82 A48 48 0 0 1 108 82" fill="none" stroke="#171412" stroke-width="26" stroke-linecap="round" />
  <path d="M12 82 A48 48 0 0 1 108 82" fill="none" stroke="#ff6b57" stroke-width="20" stroke-linecap="round" />
  <path d="M24 82 A36 36 0 0 1 96 82" fill="none" stroke="#ffe29a" stroke-width="12" stroke-linecap="round" />
  <path d="M36 82 A24 24 0 0 1 84 82" fill="none" stroke="#d5e3c4" stroke-width="10" stroke-linecap="round" />
  <path d="M48 82 A12 12 0 0 1 72 82" fill="none" stroke="#c9d6ff" stroke-width="8" stroke-linecap="round" />
</svg>`),
  },
  {
    id: "sticker-bubble",
    label: "Speech Bubble",
    src: svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100" width="140" height="116">
  <path d="M20 18 H100 A12 12 0 0 1 112 30 V64 A12 12 0 0 1 100 76 H46 L24 92 L28 76 H20 A12 12 0 0 1 8 64 V30 A12 12 0 0 1 20 18 Z" fill="#ffffff" stroke="#171412" stroke-width="4" stroke-linejoin="round" />
  <circle cx="42" cy="47" r="5" fill="#ff6b57" />
  <circle cx="60" cy="47" r="5" fill="#171412" />
  <circle cx="78" cy="47" r="5" fill="#c9d6ff" stroke="#171412" stroke-width="2" />
</svg>`),
  },
  {
    id: "sticker-moon",
    label: "Crescent Moon",
    src: svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="140" height="140">
  <path d="M74 18 A42 42 0 1 0 102 82 A32 32 0 1 1 74 18 Z" fill="#ffe29a" stroke="#171412" stroke-width="4" stroke-linejoin="round" />
  <circle cx="86" cy="36" r="5" fill="#ff6b57" stroke="#171412" stroke-width="2.5" />
  <circle cx="96" cy="54" r="3.5" fill="#171412" />
</svg>`),
  },
  {
    id: "sticker-seal",
    label: "Studio Seal",
    src: svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="140" height="140">
  <circle cx="60" cy="60" r="50" fill="#d5e3c4" stroke="#171412" stroke-width="4" />
  <circle cx="60" cy="60" r="40" fill="none" stroke="#171412" stroke-width="2.5" stroke-dasharray="6 5" />
  <polygon points="60,26 68,48 92,48 72,62 80,86 60,72 40,86 48,62 28,48 52,48" fill="#ff6b57" stroke="#171412" stroke-width="3" stroke-linejoin="round" />
</svg>`),
  },
  {
    id: "sticker-arrow",
    label: "Curved Arrow",
    src: svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100" width="140" height="116">
  <path d="M18 76 C22 36 58 22 96 34" fill="none" stroke="#171412" stroke-width="8" stroke-linecap="round" />
  <path d="M18 76 C22 36 58 22 96 34" fill="none" stroke="#ff6b57" stroke-width="4" stroke-linecap="round" />
  <polyline points="82,18 102,36 80,48" fill="none" stroke="#171412" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
</svg>`),
  },
];

export const BUILTIN_STICKER_SRCS = new Set(
  BUILTIN_STICKERS.map((sticker) => sticker.src),
);

export function isStickerItem(item) {
  if (!item || item.type !== "image") {
    return false;
  }
  return (
    BUILTIN_STICKER_SRCS.has(item.src) || String(item.id || "").startsWith("sticker-")
  );
}
