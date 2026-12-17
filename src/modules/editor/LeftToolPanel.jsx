import { useMemo, useRef, useState } from "react";
import {
  DEFAULT_EMOJI_FONT_SIZE,
  EMOJI_GROUPS,
  NOTE_COLORS,
  SWATCH_PRESETS,
  TEXT_PRESETS,
} from "./constants";
import { BUILTIN_STICKERS } from "./stickers";
import "./editor.css";

function ToolIcon({ name }) {
  if (name === "note") {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z" />
        <path d="M15 3v6h6" />
      </svg>
    );
  }
  if (name === "text") {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polyline points="4 7 4 4 20 4 20 7" />
        <line x1="9" y1="20" x2="15" y2="20" />
        <line x1="12" y1="4" x2="12" y2="20" />
      </svg>
    );
  }
  if (name === "swatch") {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="13.5" cy="6.5" r="0.5" fill="currentColor" />
        <circle cx="17.5" cy="10.5" r="0.5" fill="currentColor" />
        <circle cx="8.5" cy="7.5" r="0.5" fill="currentColor" />
        <circle cx="6.5" cy="12.5" r="0.5" fill="currentColor" />
        <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
      </svg>
    );
  }
  if (name === "image") {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <polyline points="21 15 16 10 5 21" />
      </svg>
    );
  }
  if (name === "emoji") {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M8 14s1.5 2 4 2 4-2 4-2" />
        <line x1="9" y1="9" x2="9.01" y2="9" />
        <line x1="15" y1="9" x2="15.01" y2="9" />
      </svg>
    );
  }
  if (name === "sticker") {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    );
  }
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

const TOOL_TABS = [
  { id: "note", label: "Note" },
  { id: "text", label: "Text" },
  { id: "swatch", label: "Swatch" },
  { id: "image", label: "Image" },
  { id: "emoji", label: "Emoji" },
  { id: "sticker", label: "Sticker" },
  { id: "link", label: "Link" },
];

export default function LeftToolPanel({
  canEdit,
  uploading,
  previewLoading,
  onAddNote,
  onAddText,
  onAddSwatch,
  onAddEmoji,
  onAddSticker,
  onUploadFile,
  onAddLink,
}) {
  const fileInputRef = useRef(null);
  const [activeTool, setActiveTool] = useState("note");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");
  const [emojiGroup, setEmojiGroup] = useState("all");
  const [emojiSearch, setEmojiSearch] = useState("");

  const filteredEmojis = useMemo(() => {
    const query = emojiSearch.trim().toLowerCase();
    const groups =
      emojiGroup === "all"
        ? EMOJI_GROUPS
        : EMOJI_GROUPS.filter((group) => group.id === emojiGroup);
    return groups.flatMap((group) =>
      group.items.filter(
        (item) => !query || item.name.includes(query) || item.char.includes(query),
      ),
    );
  }, [emojiGroup, emojiSearch]);

  function handleSelectTab(toolId) {
    setActiveTool((prev) => (prev === toolId ? null : toolId));
  }

  function handleDragStart(event, payload) {
    if (!canEdit) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData("application/x-moodboard-tool", JSON.stringify(payload));
    event.dataTransfer.effectAllowed = "copy";
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) {
      onUploadFile(file);
    }
  }

  async function handleLinkSubmit(event) {
    event.preventDefault();
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      setLinkError("Enter a URL to preview.");
      return;
    }
    setLinkError("");
    const ok = await onAddLink(trimmed);
    if (ok) {
      setLinkUrl("");
    }
  }

  if (!canEdit) {
    return null;
  }

  return (
    <aside className="editor-left-panel" aria-label="Add elements">
      <div className="editor-tool-rail" role="tablist" aria-label="Board tools">
        {TOOL_TABS.map((tab) => {
          const isActive = activeTool === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-expanded={isActive}
              className={`editor-tool-btn${isActive ? " is-active" : ""}`}
              onClick={() => handleSelectTab(tab.id)}
            >
              <ToolIcon name={tab.id} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTool && (
        <div
          className="editor-tool-drawer"
          role="tabpanel"
          aria-label={`${activeTool} tools`}
        >
          <div className="d-flex align-items-center justify-content-between mb-2">
            <h2 className="h6 text-capitalize mb-0">{activeTool}</h2>
            <button
              type="button"
              className="btn-close"
              aria-label={`Close ${activeTool} panel`}
              onClick={() => setActiveTool(null)}
            />
          </div>

          {activeTool === "note" && (
            <div className="d-grid gap-2">
              <p className="small text-body-secondary mb-1">
                Click or drag a note onto the board.
              </p>
              <button
                type="button"
                className="btn btn-accent btn-sm w-100 editor-touch-btn"
                onClick={() => onAddNote()}
              >
                + Add sticky note
              </button>
              <div className="d-grid gap-2 mt-1">
                {NOTE_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    draggable
                    onDragStart={(e) =>
                      handleDragStart(e, {
                        type: "note",
                        src: hex,
                        text: "New idea or studio note",
                      })
                    }
                    onClick={() => onAddNote({ src: hex })}
                    className="editor-draggable-card"
                    style={{ backgroundColor: hex }}
                  >
                    <span className="small fw-semibold">Sticky note</span>
                    <span className="small text-uppercase">{hex}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTool === "text" && (
            <div className="d-grid gap-2">
              <p className="small text-body-secondary mb-1">
                Click or drag a text style onto the board.
              </p>
              {TEXT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  draggable
                  onDragStart={(e) =>
                    handleDragStart(e, {
                      type: "text",
                      text: preset.sample,
                      fontSize: preset.fontSize,
                      width: preset.width,
                      height: preset.height,
                    })
                  }
                  onClick={() =>
                    onAddText({
                      text: preset.sample,
                      fontSize: preset.fontSize,
                      width: preset.width,
                      height: preset.height,
                    })
                  }
                  className="editor-draggable-card"
                >
                  <span
                    className="fw-semibold"
                    style={{
                      fontFamily: "Playfair Display, Georgia, serif",
                      fontSize:
                        preset.id === "heading"
                          ? "1.1rem"
                          : preset.id === "subheading"
                            ? "0.95rem"
                            : "0.85rem",
                    }}
                  >
                    {preset.label}
                  </span>
                  <span className="badge text-bg-light border">{preset.fontSize}px</span>
                </button>
              ))}
            </div>
          )}

          {activeTool === "swatch" && (
            <div className="d-grid gap-2">
              <p className="small text-body-secondary mb-1">
                Click or drag a colour swatch onto the board.
              </p>
              <button
                type="button"
                className="btn btn-accent btn-sm w-100 editor-touch-btn"
                onClick={() => onAddSwatch()}
              >
                + Add swatch
              </button>
              <div className="d-grid gap-2 mt-1">
                {SWATCH_PRESETS.map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    draggable
                    onDragStart={(e) =>
                      handleDragStart(e, {
                        type: "swatch",
                        src: preset.hex,
                        text: preset.label,
                      })
                    }
                    onClick={() => onAddSwatch({ src: preset.hex, text: preset.label })}
                    className="editor-draggable-card"
                  >
                    <span className="d-inline-flex align-items-center gap-2 min-w-0">
                      <span
                        style={{
                          width: "22px",
                          height: "22px",
                          borderRadius: "6px",
                          backgroundColor: preset.hex,
                          border: "1px solid rgb(23 20 18 / 0.25)",
                          flexShrink: 0,
                        }}
                      />
                      <span className="small fw-semibold text-truncate">
                        {preset.label}
                      </span>
                    </span>
                    <span className="small text-body-secondary text-uppercase">
                      {preset.hex}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTool === "image" && (
            <div className="d-grid gap-2">
              <p className="small text-body-secondary mb-1">
                Upload an image or GIF, drag a file onto the canvas, or press Ctrl+V to
                paste.
              </p>
              <button
                type="button"
                className="btn btn-accent btn-sm w-100 editor-touch-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? "Uploading..." : "Choose image file"}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="d-none"
                aria-label="Upload image file"
                onChange={handleFileChange}
              />
              <div className="small text-body-secondary p-2 rounded border bg-light">
                PNG, JPEG, WebP, or GIF up to 5 MB. Animated GIFs play in browsers with
                ImageDecoder support; PNG export saves a static frame.
              </div>
            </div>
          )}

          {activeTool === "emoji" && (
            <div className="d-grid gap-2">
              <p className="small text-body-secondary mb-0">
                Click or drag an emoji onto the board.
              </p>
              <label htmlFor="emoji-search-input" className="visually-hidden">
                Search emojis
              </label>
              <input
                id="emoji-search-input"
                type="search"
                className="form-control form-control-sm"
                placeholder="Search emojis..."
                value={emojiSearch}
                onChange={(e) => setEmojiSearch(e.target.value)}
              />
              <div
                className="d-flex flex-wrap gap-1"
                role="group"
                aria-label="Emoji categories"
              >
                <button
                  type="button"
                  className={`btn btn-sm ${
                    emojiGroup === "all" ? "btn-dark" : "btn-outline-dark"
                  }`}
                  onClick={() => setEmojiGroup("all")}
                >
                  All
                </button>
                {EMOJI_GROUPS.map((group) => (
                  <button
                    key={group.id}
                    type="button"
                    className={`btn btn-sm ${
                      emojiGroup === group.id ? "btn-dark" : "btn-outline-dark"
                    }`}
                    onClick={() => setEmojiGroup(group.id)}
                  >
                    {group.label}
                  </button>
                ))}
              </div>
              {filteredEmojis.length === 0 ? (
                <p className="small text-body-secondary mb-0">No matching emojis.</p>
              ) : (
                <div className="editor-emoji-grid">
                  {filteredEmojis.map((entry) => (
                    <button
                      key={entry.char}
                      type="button"
                      draggable
                      className="editor-emoji-btn"
                      aria-label={`Add ${entry.name} emoji`}
                      title={entry.name}
                      onDragStart={(e) =>
                        handleDragStart(e, {
                          type: "emoji",
                          text: entry.char,
                          fontSize: DEFAULT_EMOJI_FONT_SIZE,
                          width: 96,
                          height: 96,
                        })
                      }
                      onClick={() => onAddEmoji(entry.char)}
                    >
                      {entry.char}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTool === "sticker" && (
            <div className="d-grid gap-2">
              <p className="small text-body-secondary mb-1">
                Click or drag a sticker onto the board.
              </p>
              <div className="editor-sticker-grid">
                {BUILTIN_STICKERS.map((sticker) => (
                  <button
                    key={sticker.id}
                    type="button"
                    draggable
                    className="editor-sticker-btn"
                    aria-label={`Add ${sticker.label} sticker`}
                    onDragStart={(e) =>
                      handleDragStart(e, {
                        type: "image",
                        src: sticker.src,
                        text: sticker.label,
                        width: 140,
                        height: 140,
                      })
                    }
                    onClick={() => onAddSticker(sticker)}
                  >
                    <img src={sticker.src} alt="" className="editor-sticker-thumb" />
                    <span className="small fw-semibold text-truncate w-100 text-center">
                      {sticker.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTool === "link" && (
            <form onSubmit={handleLinkSubmit} className="d-grid gap-2" noValidate>
              <p className="small text-body-secondary mb-0">
                Paste a web URL to create a link preview card.
              </p>
              <label htmlFor="left-link-preview-url" className="visually-hidden">
                Link URL
              </label>
              <input
                id="left-link-preview-url"
                type="url"
                className="form-control form-control-sm"
                placeholder="https://example.com/article"
                value={linkUrl}
                onChange={(e) => {
                  setLinkUrl(e.target.value);
                  if (linkError) {
                    setLinkError("");
                  }
                }}
                disabled={previewLoading}
              />
              {linkError && <div className="text-danger small">{linkError}</div>}
              <button
                type="submit"
                className="btn btn-accent btn-sm w-100 editor-touch-btn"
                disabled={previewLoading}
              >
                {previewLoading ? "Fetching preview..." : "Add preview card"}
              </button>
            </form>
          )}
        </div>
      )}
    </aside>
  );
}
