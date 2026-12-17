export const BOARD_CATEGORIES = [
  { value: "uiux", label: "UI/UX" },
  { value: "fashion", label: "Fashion" },
  { value: "styling", label: "Styling" },
  { value: "interior", label: "Interior" },
  { value: "vision", label: "Vision board" },
];

export const CATEGORY_LABELS = Object.fromEntries(
  BOARD_CATEGORIES.map((entry) => [entry.value, entry.label]),
);

export const THEME_COLORS = {
  paper: "#f7f3ec",
  ink: "#171412",
  accent: "#ff6b57",
  white: "#ffffff",
};

export const DEFAULT_BOARD_BACKGROUND = "#f7f3ec";

export const BOARD_BG_PRESETS = [
  { hex: "#f7f3ec", label: "Warm Paper" },
  { hex: "#ffffff", label: "Pure White" },
  { hex: "#ede4d5", label: "Warm Sand" },
  { hex: "#d8c8b0", label: "Oatmeal Linen" },
  { hex: "#e6ece1", label: "Soft Sage" },
  { hex: "#e8edf7", label: "Mist Blue" },
  { hex: "#f7e4e0", label: "Blush Clay" },
  { hex: "#24201d", label: "Charcoal Studio" },
  { hex: "#171412", label: "Deep Ink" },
];

export const SWATCH_PRESETS = [
  { hex: "#ff6b57", label: "Coral Accent" },
  { hex: "#171412", label: "Deep Ink" },
  { hex: "#f7f3ec", label: "Warm Paper" },
  { hex: "#d8c8b0", label: "Oatmeal Linen" },
  { hex: "#e09a7c", label: "Terracotta" },
  { hex: "#c9d6ff", label: "Periwinkle" },
  { hex: "#ffcadb", label: "Blush Rose" },
  { hex: "#e3d1ff", label: "Soft Lilac" },
  { hex: "#d5e3c4", label: "Sage Leaf" },
  { hex: "#ffe29a", label: "Morning Gold" },
];

export const NOTE_COLORS = ["#ffe29a", "#f7f3ec", "#ffcadb", "#d5e3c4", "#c9d6ff"];

export const IMAGE_FRAMES = [
  { value: "none", label: "Card" },
  { value: "circle", label: "Circle" },
  { value: "rounded", label: "Rounded" },
  { value: "heart", label: "Heart" },
  { value: "star", label: "Star" },
];

export const FONT_SIZE_MIN = 10;
export const FONT_SIZE_MAX = 96;
export const FONT_SIZE_PRESETS = [12, 16, 20, 28, 36, 48];
export const DEFAULT_TEXT_FONT_SIZE = 20;
export const DEFAULT_NOTE_FONT_SIZE = 14;
export const DEFAULT_EMOJI_FONT_SIZE = 56;

export const TEXT_PRESETS = [
  {
    id: "heading",
    label: "Add a heading",
    sample: "Editorial heading",
    fontSize: 32,
    width: 280,
    height: 110,
  },
  {
    id: "subheading",
    label: "Add a subheading",
    sample: "Section subheading",
    fontSize: 22,
    width: 250,
    height: 95,
  },
  {
    id: "body",
    label: "Add body text",
    sample: "Short caption or studio note",
    fontSize: 16,
    width: 240,
    height: 100,
  },
];

export const EMOJI_GROUPS = [
  {
    id: "mood",
    label: "Mood",
    items: [
      { char: "✨", name: "sparkles" },
      { char: "🔥", name: "fire" },
      { char: "💖", name: "heart" },
      { char: "🌟", name: "star" },
      { char: "🌈", name: "rainbow" },
      { char: "☀️", name: "sun" },
      { char: "🌙", name: "moon" },
      { char: "⚡", name: "lightning" },
      { char: "💫", name: "dizzy star" },
      { char: "🎉", name: "party" },
      { char: "😍", name: "heart eyes" },
      { char: "😎", name: "cool sunglasses" },
      { char: "🥳", name: "celebrate" },
      { char: "🤩", name: "star struck" },
      { char: "🥰", name: "love" },
      { char: "🤍", name: "white heart" },
    ],
  },
  {
    id: "studio",
    label: "Studio",
    items: [
      { char: "🎨", name: "palette paint" },
      { char: "🖌️", name: "paintbrush" },
      { char: "✏️", name: "pencil" },
      { char: "📐", name: "ruler triangle" },
      { char: "✂️", name: "scissors" },
      { char: "📷", name: "camera" },
      { char: "🎞️", name: "film" },
      { char: "💡", name: "idea lightbulb" },
      { char: "📌", name: "pin" },
      { char: "📎", name: "paperclip" },
      { char: "🏷️", name: "tag label" },
      { char: "🧩", name: "puzzle" },
      { char: "🪞", name: "mirror" },
      { char: "🪩", name: "disco ball" },
      { char: "💎", name: "gem diamond" },
      { char: "🪄", name: "magic wand" },
    ],
  },
  {
    id: "style",
    label: "Style",
    items: [
      { char: "👗", name: "dress" },
      { char: "🧥", name: "coat jacket" },
      { char: "👠", name: "heel shoe" },
      { char: "👜", name: "handbag" },
      { char: "🕶️", name: "sunglasses" },
      { char: "👒", name: "hat" },
      { char: "🧣", name: "scarf" },
      { char: "💍", name: "ring" },
      { char: "💄", name: "lipstick" },
      { char: "🧵", name: "thread" },
      { char: "🪡", name: "needle" },
      { char: "👟", name: "sneaker" },
      { char: "🎀", name: "ribbon bow" },
      { char: "👑", name: "crown" },
    ],
  },
  {
    id: "nature",
    label: "Nature",
    items: [
      { char: "🌿", name: "leaf herb" },
      { char: "🌸", name: "blossom flower" },
      { char: "🌺", name: "hibiscus" },
      { char: "🌻", name: "sunflower" },
      { char: "🌵", name: "cactus" },
      { char: "🪴", name: "potted plant" },
      { char: "🪵", name: "wood" },
      { char: "🕯️", name: "candle" },
      { char: "🛋️", name: "sofa couch" },
      { char: "🏺", name: "vase ceramic" },
      { char: "🍵", name: "matcha tea" },
      { char: "☕", name: "coffee" },
      { char: "🥐", name: "croissant" },
      { char: "🍓", name: "strawberry" },
      { char: "🍒", name: "cherry" },
    ],
  },
];

export const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2.5;
export const ZOOM_STEP = 0.15;
