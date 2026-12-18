import { useEffect, useState } from "react";
import {
  BOARD_BG_PRESETS,
  BOARD_CATEGORIES,
  DEFAULT_BOARD_BACKGROUND,
  DEFAULT_EMOJI_FONT_SIZE,
  DEFAULT_NOTE_FONT_SIZE,
  DEFAULT_TEXT_FONT_SIZE,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  FONT_SIZE_PRESETS,
  IMAGE_FRAMES,
  NOTE_COLORS,
  SWATCH_PRESETS,
} from "./constants";
import { isStickerItem } from "./stickers";

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function describeItem(item) {
  if (item.text) {
    return item.text;
  }
  if (item.type === "swatch") {
    return item.src || "Colour swatch";
  }
  if (item.type === "link") {
    return item.src || "Link card";
  }
  if (item.type === "image") {
    return "Image";
  }
  if (item.type === "note") {
    return "Sticky note";
  }
  if (item.type === "emoji") {
    return "Emoji";
  }
  return "Text block";
}

function getDefaultFontSize(item) {
  if (item?.type === "emoji") {
    return DEFAULT_EMOJI_FONT_SIZE;
  }
  return item?.type === "note" ? DEFAULT_NOTE_FONT_SIZE : DEFAULT_TEXT_FONT_SIZE;
}

export default function SidebarPanels({
  board,
  items,
  selectedItem,
  canEdit,
  onSelectItem,
  onUpdateItem,
  onDeleteItem,
  onDuplicateItem,
  onReorderLayer,
  onUpdateBoardMeta,
  onStartCrop,
}) {
  const persistedVisibility = board.visibility === "public" ? "public" : "private";
  const [activeTab, setActiveTab] = useState("inspector");
  const [metaTitle, setMetaTitle] = useState(board.title || "");
  const [metaCategory, setMetaCategory] = useState(board.category || "uiux");
  const [metaVisibility, setMetaVisibility] = useState(persistedVisibility);
  const [metaTags, setMetaTags] = useState((board.tags || []).join(", "));
  const [metaSaving, setMetaSaving] = useState(false);
  const [metaSuccess, setMetaSuccess] = useState("");
  const [metaError, setMetaError] = useState("");
  const [bgHex, setBgHex] = useState(board.backgroundColor || DEFAULT_BOARD_BACKGROUND);
  const [swatchHex, setSwatchHex] = useState("#ff6b57");
  const [fontSizeDraft, setFontSizeDraft] = useState("20");

  useEffect(() => {
    setMetaTitle(board.title || "");
    setMetaCategory(board.category || "uiux");
    setMetaVisibility(board.visibility === "public" ? "public" : "private");
    setMetaTags((board.tags || []).join(", "));
    setBgHex(board.backgroundColor || DEFAULT_BOARD_BACKGROUND);
  }, [board.backgroundColor, board.category, board.tags, board.title, board.visibility]);

  useEffect(() => {
    if (selectedItem?.type === "swatch") {
      setSwatchHex(selectedItem.src || "#ff6b57");
    }
    if (
      selectedItem &&
      (selectedItem.type === "text" ||
        selectedItem.type === "note" ||
        selectedItem.type === "emoji")
    ) {
      const size = selectedItem.fontSize ?? getDefaultFontSize(selectedItem);
      setFontSizeDraft(String(size));
    }
  }, [selectedItem]);

  const layersTopToBottom = [...items].sort((a, b) => (b.z || 0) - (a.z || 0));

  function applyFontSize(rawValue) {
    if (!selectedItem || !canEdit) {
      return;
    }
    const clamped = Math.max(8, Math.min(200, Math.round(rawValue)));
    setFontSizeDraft(String(clamped));
    onUpdateItem(selectedItem.id, { fontSize: clamped });
  }

  function applyBackgroundColor(hex) {
    if (!canEdit) {
      return;
    }
    const normalized = hex.toLowerCase();
    setBgHex(normalized);
    onUpdateBoardMeta({ backgroundColor: normalized });
  }

  async function handleMetaSubmit(event) {
    event.preventDefault();
    const trimmed = metaTitle.trim();
    if (!trimmed) {
      setMetaError("Board title cannot be empty.");
      setMetaSuccess("");
      return;
    }
    const tags = metaTags
      .split(",")
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 15);

    const previousVisibility = board.visibility === "public" ? "public" : "private";
    const visibilityChanged =
      board.myRole === "owner" && metaVisibility !== previousVisibility;

    setMetaSaving(true);
    setMetaError("");
    setMetaSuccess("");
    try {
      const savedBoard = await onUpdateBoardMeta(
        {
          title: trimmed,
          category: metaCategory,
          ...(board.myRole === "owner" ? { visibility: metaVisibility } : {}),
          tags,
        },
        { immediate: true },
      );

      const confirmedVisibility = savedBoard?.visibility || previousVisibility;
      if (visibilityChanged && savedBoard?.visibility) {
        setMetaSuccess(
          confirmedVisibility === "private"
            ? "Board visibility changed to Private."
            : "Board visibility changed to Public.",
        );
      } else {
        setMetaSuccess("Board details saved.");
      }
    } catch (err) {
      setMetaVisibility(previousVisibility);
      setMetaError(err.message || "Failed to save board details.");
    } finally {
      setMetaSaving(false);
    }
  }

  const isSelectedSticker = isStickerItem(selectedItem);

  const currentFontSize = selectedItem
    ? (selectedItem.fontSize ?? getDefaultFontSize(selectedItem))
    : DEFAULT_TEXT_FONT_SIZE;

  const pickerBgHex = HEX_COLOR_RE.test(bgHex)
    ? bgHex
    : board.backgroundColor || DEFAULT_BOARD_BACKGROUND;

  return (
    <aside
      className="surface-card p-3 h-100 d-flex flex-column"
      aria-label="Item and board settings"
    >
      <div className="btn-group w-100 mb-3" role="tablist" aria-label="Editor sidebar">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "inspector"}
          className={`btn btn-sm ${
            activeTab === "inspector" ? "btn-dark" : "btn-outline-dark"
          }`}
          onClick={() => setActiveTab("inspector")}
        >
          Settings
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "layers"}
          className={`btn btn-sm ${
            activeTab === "layers" ? "btn-dark" : "btn-outline-dark"
          }`}
          onClick={() => setActiveTab("layers")}
        >
          Layers ({items.length})
        </button>
      </div>

      {activeTab === "inspector" ? (
        selectedItem ? (
          <div className="d-grid gap-3">
            <div className="d-flex align-items-center justify-content-between">
              <span className="badge text-bg-light border text-uppercase">
                {isSelectedSticker ? "sticker" : selectedItem.type}
              </span>
              <button
                type="button"
                className="btn btn-link btn-sm link-dark p-0"
                onClick={() => onSelectItem(null)}
              >
                Board settings
              </button>
            </div>

            {(selectedItem.type === "text" ||
              selectedItem.type === "note" ||
              selectedItem.type === "emoji") && (
              <div className="p-2 rounded border bg-light">
                <span className="form-label fw-semibold small d-block mb-2">
                  Font size
                </span>
                <div className="d-flex align-items-center gap-2 mb-2">
                  <button
                    type="button"
                    className="btn btn-outline-dark editor-touch-btn"
                    aria-label="Decrease font size"
                    onClick={() => applyFontSize(currentFontSize - 2)}
                    disabled={!canEdit || currentFontSize <= 8}
                  >
                    -
                  </button>
                  <div className="input-group flex-grow-1">
                    <label htmlFor="inspector-font-size" className="visually-hidden">
                      Font size in pixels
                    </label>
                    <input
                      id="inspector-font-size"
                      type="number"
                      min={8}
                      max={200}
                      className="form-control text-center fw-semibold"
                      style={{ minHeight: "44px" }}
                      value={fontSizeDraft}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setFontSizeDraft(raw);
                        const parsed = Number(raw);
                        if (Number.isFinite(parsed) && parsed >= 8 && parsed <= 200) {
                          onUpdateItem(selectedItem.id, {
                            fontSize: Math.round(parsed),
                          });
                        }
                      }}
                      onBlur={() =>
                        applyFontSize(Number(fontSizeDraft) || currentFontSize)
                      }
                      disabled={!canEdit}
                    />
                    <span className="input-group-text">px</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline-dark editor-touch-btn"
                    aria-label="Increase font size"
                    onClick={() => applyFontSize(currentFontSize + 2)}
                    disabled={!canEdit || currentFontSize >= 200}
                  >
                    +
                  </button>
                </div>

                <label htmlFor="inspector-font-slider" className="visually-hidden">
                  Font size slider
                </label>
                <input
                  id="inspector-font-slider"
                  type="range"
                  min={FONT_SIZE_MIN}
                  max={FONT_SIZE_MAX}
                  step={1}
                  className="form-range editor-font-slider mb-2"
                  value={Math.min(
                    FONT_SIZE_MAX,
                    Math.max(FONT_SIZE_MIN, currentFontSize),
                  )}
                  onChange={(e) => applyFontSize(Number(e.target.value))}
                  disabled={!canEdit}
                />

                <div
                  className="d-flex flex-wrap gap-1"
                  role="group"
                  aria-label="Font size presets"
                >
                  {FONT_SIZE_PRESETS.map((size) => (
                    <button
                      key={size}
                      type="button"
                      className={`btn btn-sm editor-font-preset-btn ${
                        currentFontSize === size ? "btn-dark" : "btn-outline-dark"
                      }`}
                      aria-pressed={currentFontSize === size}
                      onClick={() => applyFontSize(size)}
                      disabled={!canEdit}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {selectedItem.type === "image" && (
              <div className="p-2 rounded border bg-light d-grid gap-2">
                <span className="form-label fw-semibold small mb-0">
                  {isSelectedSticker ? "Sticker editing" : "Image editing"}
                </span>

                {!isSelectedSticker && (
                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-accent btn-sm flex-grow-1"
                      onClick={() => onStartCrop?.(selectedItem)}
                      disabled={!canEdit}
                    >
                      Crop
                    </button>
                    {selectedItem.crop && (
                      <button
                        type="button"
                        className="btn btn-outline-dark btn-sm rounded-pill"
                        onClick={() => onUpdateItem(selectedItem.id, { crop: null })}
                        disabled={!canEdit}
                      >
                        Reset crop
                      </button>
                    )}
                  </div>
                )}

                <div className="d-flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={`btn btn-sm flex-grow-1 ${
                      selectedItem.flipX ? "btn-dark" : "btn-outline-dark"
                    }`}
                    aria-pressed={Boolean(selectedItem.flipX)}
                    onClick={() =>
                      onUpdateItem(selectedItem.id, { flipX: !selectedItem.flipX })
                    }
                    disabled={!canEdit}
                  >
                    Flip H
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm flex-grow-1 ${
                      selectedItem.flipY ? "btn-dark" : "btn-outline-dark"
                    }`}
                    aria-pressed={Boolean(selectedItem.flipY)}
                    onClick={() =>
                      onUpdateItem(selectedItem.id, { flipY: !selectedItem.flipY })
                    }
                    disabled={!canEdit}
                  >
                    Flip V
                  </button>
                </div>

                <div className="d-flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-dark btn-sm flex-grow-1"
                    onClick={() =>
                      onUpdateItem(selectedItem.id, {
                        rotation:
                          ((((selectedItem.rotation || 0) - 90) % 360) + 360) % 360,
                      })
                    }
                    disabled={!canEdit}
                  >
                    Rotate -90°
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-dark btn-sm flex-grow-1"
                    onClick={() =>
                      onUpdateItem(selectedItem.id, {
                        rotation: ((selectedItem.rotation || 0) + 90) % 360,
                      })
                    }
                    disabled={!canEdit}
                  >
                    Rotate +90°
                  </button>
                </div>

                {!isSelectedSticker && (
                  <div>
                    <span className="form-label fw-semibold small d-block mb-1">
                      Shape frame
                    </span>
                    <div
                      className="d-flex flex-wrap gap-1"
                      role="group"
                      aria-label="Image shape frame"
                    >
                      {IMAGE_FRAMES.map((frameOption) => {
                        const activeFrame =
                          (selectedItem.frame || "none") === frameOption.value;
                        return (
                          <button
                            key={frameOption.value}
                            type="button"
                            className={`btn btn-sm ${
                              activeFrame ? "btn-dark" : "btn-outline-dark"
                            }`}
                            aria-pressed={activeFrame}
                            onClick={() =>
                              onUpdateItem(selectedItem.id, {
                                frame: frameOption.value,
                              })
                            }
                            disabled={!canEdit}
                          >
                            {frameOption.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {selectedItem.type === "swatch" && (
              <div>
                <label
                  htmlFor="swatch-color-input"
                  className="form-label fw-semibold small"
                >
                  Swatch colour
                </label>
                <div className="d-flex gap-2 align-items-center mb-2">
                  <input
                    id="swatch-color-input"
                    type="color"
                    className="form-control form-control-color"
                    value={HEX_COLOR_RE.test(swatchHex) ? swatchHex : "#ff6b57"}
                    onChange={(e) => {
                      setSwatchHex(e.target.value);
                      onUpdateItem(selectedItem.id, { src: e.target.value });
                    }}
                    disabled={!canEdit}
                  />
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    aria-label="Hex colour code"
                    value={swatchHex}
                    onChange={(e) => {
                      const next = e.target.value;
                      setSwatchHex(next);
                      if (HEX_COLOR_RE.test(next)) {
                        onUpdateItem(selectedItem.id, { src: next.toLowerCase() });
                      }
                    }}
                    disabled={!canEdit}
                  />
                </div>
                <div className="d-flex flex-wrap gap-1">
                  {SWATCH_PRESETS.map((preset) => (
                    <button
                      key={preset.hex}
                      type="button"
                      title={preset.label}
                      aria-label={`Select ${preset.label}`}
                      className="btn p-0"
                      style={{
                        width: "24px",
                        height: "24px",
                        borderRadius: "6px",
                        backgroundColor: preset.hex,
                        border: "1px solid rgb(23 20 18 / 0.25)",
                      }}
                      onClick={() => {
                        setSwatchHex(preset.hex);
                        onUpdateItem(selectedItem.id, {
                          src: preset.hex,
                          text: selectedItem.text || preset.label,
                        });
                      }}
                      disabled={!canEdit}
                    />
                  ))}
                </div>
              </div>
            )}

            {selectedItem.type === "note" && (
              <div>
                <span className="form-label fw-semibold small d-block">Note tone</span>
                <div className="d-flex flex-wrap gap-2">
                  {NOTE_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Set note colour ${hex}`}
                      className="btn p-0"
                      style={{
                        width: "28px",
                        height: "28px",
                        borderRadius: "8px",
                        backgroundColor: hex,
                        border:
                          (selectedItem.src || "#ffe29a") === hex
                            ? "2px solid var(--ink)"
                            : "1px solid rgb(23 20 18 / 0.25)",
                      }}
                      onClick={() => onUpdateItem(selectedItem.id, { src: hex })}
                      disabled={!canEdit}
                    />
                  ))}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="inspector-text" className="form-label fw-semibold small">
                {isSelectedSticker
                  ? "Sticker label"
                  : selectedItem.type === "image"
                    ? "Caption"
                    : selectedItem.type === "swatch"
                      ? "Swatch name"
                      : selectedItem.type === "link"
                        ? "Link title"
                        : "Text"}
              </label>
              <textarea
                id="inspector-text"
                rows={
                  selectedItem.type === "note" || selectedItem.type === "text" ? 4 : 2
                }
                className="form-control form-control-sm"
                value={selectedItem.text || ""}
                onChange={(e) => onUpdateItem(selectedItem.id, { text: e.target.value })}
                maxLength={2000}
                disabled={!canEdit}
              />
            </div>

            {selectedItem.type === "link" && selectedItem.src && (
              <div>
                <span className="form-label fw-semibold small d-block">Destination</span>
                <a
                  href={selectedItem.src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="small link-dark text-break d-inline-block"
                >
                  {selectedItem.src}
                </a>
              </div>
            )}

            <div className="row g-2">
              <div className="col-6">
                <label htmlFor="inspector-x" className="form-label small mb-1">
                  X
                </label>
                <input
                  id="inspector-x"
                  type="number"
                  className="form-control form-control-sm"
                  value={Math.round(selectedItem.x || 0)}
                  onChange={(e) =>
                    onUpdateItem(selectedItem.id, { x: Number(e.target.value) || 0 })
                  }
                  disabled={!canEdit}
                />
              </div>
              <div className="col-6">
                <label htmlFor="inspector-y" className="form-label small mb-1">
                  Y
                </label>
                <input
                  id="inspector-y"
                  type="number"
                  className="form-control form-control-sm"
                  value={Math.round(selectedItem.y || 0)}
                  onChange={(e) =>
                    onUpdateItem(selectedItem.id, { y: Number(e.target.value) || 0 })
                  }
                  disabled={!canEdit}
                />
              </div>
              <div className="col-6">
                <label htmlFor="inspector-w" className="form-label small mb-1">
                  Width
                </label>
                <input
                  id="inspector-w"
                  type="number"
                  min={60}
                  max={4000}
                  className="form-control form-control-sm"
                  value={Math.round(selectedItem.width || 220)}
                  onChange={(e) =>
                    onUpdateItem(selectedItem.id, {
                      width: Math.max(60, Number(e.target.value) || 60),
                    })
                  }
                  disabled={!canEdit}
                />
              </div>
              <div className="col-6">
                <label htmlFor="inspector-h" className="form-label small mb-1">
                  Height
                </label>
                <input
                  id="inspector-h"
                  type="number"
                  min={50}
                  max={4000}
                  className="form-control form-control-sm"
                  value={Math.round(selectedItem.height || 160)}
                  onChange={(e) =>
                    onUpdateItem(selectedItem.id, {
                      height: Math.max(50, Number(e.target.value) || 50),
                    })
                  }
                  disabled={!canEdit}
                />
              </div>
              <div className="col-12">
                <label htmlFor="inspector-rot" className="form-label small mb-1">
                  Rotation (degrees)
                </label>
                <input
                  id="inspector-rot"
                  type="number"
                  min={-360}
                  max={360}
                  className="form-control form-control-sm"
                  value={Math.round(selectedItem.rotation || 0)}
                  onChange={(e) =>
                    onUpdateItem(selectedItem.id, {
                      rotation: Math.max(
                        -360,
                        Math.min(360, Number(e.target.value) || 0),
                      ),
                    })
                  }
                  disabled={!canEdit}
                />
              </div>
            </div>

            {canEdit && (
              <div className="d-grid gap-2 pt-2 border-top">
                <div
                  className="btn-group btn-group-sm"
                  role="group"
                  aria-label="Layer order"
                >
                  <button
                    type="button"
                    className="btn btn-outline-dark"
                    onClick={() => onReorderLayer(selectedItem.id, "forward")}
                  >
                    Forward
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-dark"
                    onClick={() => onReorderLayer(selectedItem.id, "backward")}
                  >
                    Backward
                  </button>
                </div>
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-dark btn-sm rounded-pill flex-grow-1"
                    onClick={() => onDuplicateItem(selectedItem.id)}
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm rounded-pill flex-grow-1"
                    onClick={() => onDeleteItem(selectedItem.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="d-grid gap-3">
            <div>
              <h2 className="h5 mb-2">Board background</h2>
              <div className="d-flex align-items-center gap-2 mb-2">
                <label htmlFor="board-bg-color" className="visually-hidden">
                  Board background colour picker
                </label>
                <input
                  id="board-bg-color"
                  type="color"
                  className="form-control form-control-color"
                  value={pickerBgHex}
                  onChange={(e) => applyBackgroundColor(e.target.value)}
                  disabled={!canEdit}
                />
                <input
                  type="text"
                  className="form-control form-control-sm"
                  aria-label="Board background hex colour"
                  value={bgHex}
                  onChange={(e) => {
                    const next = e.target.value;
                    setBgHex(next);
                    if (HEX_COLOR_RE.test(next.trim())) {
                      applyBackgroundColor(next.trim());
                    }
                  }}
                  disabled={!canEdit}
                />
              </div>
              <div
                className="d-flex flex-wrap gap-2"
                role="group"
                aria-label="Background colour presets"
              >
                {BOARD_BG_PRESETS.map((preset) => {
                  const isActive = pickerBgHex.toLowerCase() === preset.hex.toLowerCase();
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      title={preset.label}
                      aria-label={`Set background ${preset.label}`}
                      aria-pressed={isActive}
                      className="btn editor-color-preset"
                      style={{
                        backgroundColor: preset.hex,
                        border: isActive
                          ? "2px solid var(--accent)"
                          : "1px solid rgb(23 20 18 / 0.25)",
                      }}
                      onClick={() => applyBackgroundColor(preset.hex)}
                      disabled={!canEdit}
                    />
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleMetaSubmit} className="d-grid gap-2 pt-3 border-top">
              <h2 className="h5 mb-1">Board details</h2>
              {metaError && (
                <div className="alert alert-danger py-2 px-2 small mb-0" role="alert">
                  {metaError}
                </div>
              )}
              {metaSuccess && (
                <div className="alert alert-success py-2 px-2 small mb-0" role="status">
                  {metaSuccess}
                </div>
              )}
              <div>
                <label
                  htmlFor="board-meta-title"
                  className="form-label small fw-semibold"
                >
                  Title
                </label>
                <input
                  id="board-meta-title"
                  type="text"
                  className="form-control form-control-sm"
                  value={metaTitle}
                  onChange={(e) => {
                    setMetaTitle(e.target.value);
                    setMetaSuccess("");
                  }}
                  maxLength={120}
                  disabled={!canEdit || metaSaving}
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="board-meta-category"
                  className="form-label small fw-semibold"
                >
                  Category
                </label>
                <select
                  id="board-meta-category"
                  className="form-select form-select-sm"
                  value={metaCategory}
                  onChange={(e) => {
                    setMetaCategory(e.target.value);
                    setMetaSuccess("");
                  }}
                  disabled={!canEdit || metaSaving}
                >
                  {BOARD_CATEGORIES.map((entry) => (
                    <option key={entry.value} value={entry.value}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </div>
              {board.myRole === "owner" && (
                <div>
                  <label
                    htmlFor="board-meta-visibility"
                    className="form-label small fw-semibold"
                  >
                    Visibility
                  </label>
                  <select
                    id="board-meta-visibility"
                    className="form-select form-select-sm"
                    value={metaVisibility}
                    onChange={(e) => {
                      setMetaVisibility(e.target.value);
                      setMetaSuccess("");
                      setMetaError("");
                    }}
                    disabled={metaSaving}
                  >
                    <option value="private">Private</option>
                    <option value="public">Public</option>
                  </select>
                </div>
              )}
              <div>
                <label htmlFor="board-meta-tags" className="form-label small fw-semibold">
                  Tags
                </label>
                <input
                  id="board-meta-tags"
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="minimal, editorial"
                  value={metaTags}
                  onChange={(e) => {
                    setMetaTags(e.target.value);
                    setMetaSuccess("");
                  }}
                  disabled={!canEdit || metaSaving}
                />
              </div>
              {canEdit && (
                <button
                  type="submit"
                  className="btn btn-accent btn-sm mt-1"
                  disabled={metaSaving}
                >
                  {metaSaving ? "Saving..." : "Apply board details"}
                </button>
              )}
            </form>

            <div className="pt-3 border-top small text-body-secondary">
              <p className="fw-semibold text-dark mb-1">Canvas tips</p>
              <ul className="ps-3 mb-0">
                <li>Click an item to edit its settings, resize, or rotate.</li>
                <li>Click or drag elements from the left panel onto the board.</li>
                <li>Press Ctrl+V to paste a clipboard image or drop a file here.</li>
                <li>Press Ctrl+Z / Ctrl+Y for undo and redo.</li>
              </ul>
            </div>
          </div>
        )
      ) : layersTopToBottom.length === 0 ? (
        <p className="small text-body-secondary mb-0">
          No layers yet. Add an item from the left panel.
        </p>
      ) : (
        <ul
          className="list-group list-group-flush overflow-auto"
          style={{ maxHeight: "56vh" }}
        >
          {layersTopToBottom.map((item, idx) => {
            const isSelected = selectedItem?.id === item.id;
            return (
              <li
                key={item.id}
                className="list-group-item px-2 py-2 d-flex align-items-center gap-2"
                style={{
                  background: isSelected ? "var(--paper)" : "transparent",
                  borderRadius: "8px",
                }}
              >
                <button
                  type="button"
                  className="btn btn-link link-dark text-decoration-none text-start p-0 flex-grow-1 text-truncate"
                  onClick={() => onSelectItem(item.id)}
                >
                  <span className="badge text-bg-light border me-2 text-uppercase">
                    {item.type}
                  </span>
                  <span className="small">{describeItem(item)}</span>
                </button>
                {canEdit && (
                  <div
                    className="btn-group btn-group-sm"
                    role="group"
                    aria-label="Reorder layer"
                  >
                    <button
                      type="button"
                      className="btn btn-outline-dark"
                      title="Bring forward"
                      aria-label="Bring forward"
                      disabled={idx === 0}
                      onClick={() => onReorderLayer(item.id, "forward")}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-dark"
                      title="Send backward"
                      aria-label="Send backward"
                      disabled={idx === layersTopToBottom.length - 1}
                      onClick={() => onReorderLayer(item.id, "backward")}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-danger"
                      title="Delete layer"
                      aria-label="Delete layer"
                      onClick={() => onDeleteItem(item.id)}
                    >
                      ×
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
