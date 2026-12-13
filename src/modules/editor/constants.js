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
