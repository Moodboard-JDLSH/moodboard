import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../shared/api";
import DragTile from "../shared/DragTile";
import Tile from "../shared/Tile";
import { LANDING_IMAGES } from "./landingImages";

const HERO_SAMPLES = [
  {
    name: "Linen texture",
    color: "#d8c8b0",
    image: LANDING_IMAGES.heroLinenTexture,
  },
  {
    name: "Terracotta",
    color: "#e09a7c",
    image: LANDING_IMAGES.heroTerracotta,
  },
  {
    name: "Slow mornings",
    color: "#ffffff",
    image: LANDING_IMAGES.heroSlowMornings,
  },
  {
    name: "Rattan chair",
    color: "#e9d3a8",
    image: LANDING_IMAGES.heroRattanChair,
  },
];

const DOORS = [
  {
    name: "UI/UX",
    color: "#c9d6ff",
    note: "Design systems, type scales, grids",
    image: LANDING_IMAGES.boardGridStudy,
  },
  {
    name: "Fashion",
    color: "#ffcadb",
    note: "Silhouettes, capsules, fabric studies",
    image: LANDING_IMAGES.boardOversizedCoat,
  },
  {
    name: "Styling",
    color: "#e3d1ff",
    note: "Props, ceramics, tabletop sets",
    image: LANDING_IMAGES.boardStonewarePitcher,
  },
  {
    name: "Interior",
    color: "#d5e3c4",
    note: "Materials, plaster, natural light",
    image: LANDING_IMAGES.boardRattanLounge,
  },
  {
    name: "Vision board",
    color: "#ffe29a",
    note: "Rituals, goals, creative focus",
    image: LANDING_IMAGES.doorVisionBoard,
  },
];

const STEPS = [
  {
    title: "Collect images and links",
    detail:
      "Upload references, paste URLs with safe preview cards, and pin hex swatches.",
  },
  {
    title: "Arrange them together",
    detail: "Drag, resize, rotate, and comment live with teammates on one shared canvas.",
  },
  {
    title: "Share or export",
    detail: "Publish to the community wall, generate CSS themes, or export crisp PNGs.",
  },
];

const THEME_PRESETS = [
  {
    name: "Editorial Paper",
    paper: "#f7f3ec",
    ink: "#171412",
    accent: "#ff6b57",
    primary: "#c9d6ff",
  },
  {
    name: "Terracotta Courtyard",
    paper: "#f7f3ec",
    ink: "#171412",
    accent: "#e09a7c",
    primary: "#d5e3c4",
  },
  {
    name: "Autumn Linen",
    paper: "#ffffff",
    ink: "#171412",
    accent: "#d8c8b0",
    primary: "#ffcadb",
  },
];

const DEMO_DEFAULT_ITEMS = [
  {
    id: "demo-1",
    label: "Warm plaster",
    color: "#e09a7c",
    image: LANDING_IMAGES.boardTerracottaPlaster,
  },
  { id: "demo-2", label: "Editorial serif", color: "#ffffff", kind: "serif" },
  {
    id: "demo-3",
    label: "Coral accent",
    color: "#ff6b57",
    kind: "swatch",
    hex: "#ff6b57",
  },
];

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const input = document.createElement("textarea");
  input.value = text;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.appendChild(input);
  input.select();
  document.execCommand("copy");
  document.body.removeChild(input);
}

const COMMUNITY_IMAGE_BY_CATEGORY = {
  uiux: LANDING_IMAGES.boardGridStudy,
  fashion: LANDING_IMAGES.boardOatmealLinen,
  styling: LANDING_IMAGES.boardStonewarePitcher,
  interior: LANDING_IMAGES.boardRattanLounge,
};

function LandingTileImage({ image, lazy = false }) {
  const [failed, setFailed] = useState(false);

  if (!image?.src || failed) {
    return null;
  }

  return (
    <img
      src={image.src}
      alt={image.alt}
      width={image.width}
      height={image.height}
      loading={lazy ? "lazy" : undefined}
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
      className="w-100 rounded-2 mb-2"
      style={{ height: "110px", objectFit: "cover" }}
    />
  );
}

export default function Landing() {
  const [selectedPresetIndex, setSelectedPresetIndex] = useState(0);
  const [previewSurfaceWhite, setPreviewSurfaceWhite] = useState(false);
  const [copiedHex, setCopiedHex] = useState(false);
  const [demoItems, setDemoItems] = useState(DEMO_DEFAULT_ITEMS);
  const [demoNote, setDemoNote] = useState("");
  const [communityBoards, setCommunityBoards] = useState([]);
  const [communityLoading, setCommunityLoading] = useState(true);
  const [communityError, setCommunityError] = useState("");
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadCommunityPreview() {
      setCommunityLoading(true);
      setCommunityError("");
      try {
        const data = await apiRequest("/api/explore?sort=popular");
        if (active) {
          setCommunityBoards((data.boards || []).slice(0, 3));
        }
      } catch (err) {
        if (active) {
          setCommunityError(err.message || "Community wall preview unavailable");
        }
      } finally {
        if (active) {
          setCommunityLoading(false);
        }
      }
    }
    loadCommunityPreview();
    return () => {
      active = false;
    };
  }, []);

  function handleAddDemoNote(event) {
    event.preventDefault();
    const trimmed = demoNote.trim();
    if (!trimmed) {
      return;
    }
    setDemoItems((prev) => [
      ...prev.slice(-4),
      {
        id: `demo-${Date.now()}`,
        label: trimmed,
        color: "#ffe29a",
      },
    ]);
    setDemoNote("");
  }

  async function handleCopyAccentCode(hex) {
    try {
      await copyText(hex);
    } catch {
      return;
    }
    setCopiedHex(true);
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => {
      setCopiedHex(false);
    }, 1500);
  }

  const activePreset = THEME_PRESETS[selectedPresetIndex];
  const cssSnippet = `:root {\n  --theme-paper: ${activePreset.paper};\n  --theme-ink: ${activePreset.ink};\n  --theme-primary: ${activePreset.primary};\n  --theme-accent: ${activePreset.accent};\n}`;

  return (
    <>
      <section className="text-center py-5">
        <h1 className="display-4 mb-3">Pin it. Shape it. Build it together.</h1>
        <p
          className="lead text-body-secondary mx-auto mb-4"
          style={{ maxWidth: "640px" }}
        >
          A calm collaborative moodboard studio for UI/UX, fashion, styling, interiors,
          and vision boards. Drag the pieces around to try it.
        </p>
        <div className="d-flex flex-wrap justify-content-center gap-2 mb-4">
          <Link to="/editor" className="btn btn-accent px-4 py-2">
            Start a board
          </Link>
          <Link to="/explore" className="btn btn-outline-dark rounded-pill px-4 py-2">
            Explore community
          </Link>
        </div>
        <div className="row row-cols-2 row-cols-md-4 g-3 mt-2">
          {HERO_SAMPLES.map((sample) => (
            <DragTile key={sample.name} color={sample.color}>
              <LandingTileImage image={sample.image} />
              <span className="fw-semibold d-block">{sample.name}</span>
            </DragTile>
          ))}
        </div>
      </section>

      <section className="py-5">
        <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-3">
          <div>
            <h2 className="mb-1">Five doors</h2>
            <p className="text-body-secondary mb-0">
              Pick a creative discipline to browse public boards or launch your own.
            </p>
          </div>
          <Link to="/explore" className="link-dark fw-semibold">
            Browse all categories
          </Link>
        </div>
        <div className="row row-cols-2 row-cols-md-5 g-3">
          {DOORS.map((door) => (
            <div className="col" key={door.name}>
              <Link
                to="/explore"
                className="text-decoration-none text-reset d-block h-100"
              >
                <Tile color={door.color}>
                  <LandingTileImage image={door.image} lazy />
                  <div className="fw-semibold mb-1">{door.name}</div>
                  <p className="small text-body-secondary mb-0">{door.note}</p>
                </Tile>
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="py-5">
        <h2 className="mb-3">How it works</h2>
        <div className="row row-cols-1 row-cols-md-3 g-3">
          {STEPS.map((step, index) => (
            <div className="col" key={step.title}>
              <Tile>
                <span className="badge text-bg-dark rounded-pill mb-2">
                  Step {index + 1}
                </span>
                <div className="h5 mb-1">{step.title}</div>
                <p className="small text-body-secondary mb-0">{step.detail}</p>
              </Tile>
            </div>
          ))}
        </div>
      </section>

      <section className="py-5">
        <div className="surface-card p-4 p-md-5">
          <div className="row g-4 align-items-center">
            <div className="col-12 col-lg-5">
              <span className="badge text-bg-light border mb-2">Live demo</span>
              <h2 className="mb-2">Try the studio canvas</h2>
              <p className="text-body-secondary mb-3">
                Pin a quick note and drag the tiles below. Open the full Konva editor for
                uploads, rotation, undo/redo, live cursors, and PNG export.
              </p>
              <form onSubmit={handleAddDemoNote} className="d-flex gap-2 mb-3">
                <label htmlFor="landing-demo-note" className="visually-hidden">
                  Add a demo note
                </label>
                <input
                  id="landing-demo-note"
                  type="text"
                  className="form-control"
                  placeholder="Pin a quick note..."
                  value={demoNote}
                  onChange={(event) => setDemoNote(event.target.value)}
                  maxLength={60}
                />
                <button type="submit" className="btn btn-accent px-3">
                  Pin
                </button>
              </form>
              <div className="d-flex flex-wrap gap-2">
                <Link
                  to="/editor"
                  className="btn btn-outline-dark btn-sm rounded-pill px-3"
                >
                  Open full editor
                </Link>
                <button
                  type="button"
                  className="btn btn-outline-dark btn-sm rounded-pill px-3"
                  onClick={() => setDemoItems(DEMO_DEFAULT_ITEMS)}
                >
                  Reset tiles
                </button>
              </div>
            </div>

            <div className="col-12 col-lg-7">
              <div
                className="p-3 rounded-3 border"
                style={{ background: "var(--paper)" }}
              >
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <span className="small fw-semibold">Interactive board preview</span>
                  <span className="small text-body-secondary">Drag any tile</span>
                </div>
                <div className="row row-cols-2 row-cols-sm-3 g-3">
                  {demoItems.map((item) => (
                    <DragTile key={item.id} color={item.color}>
                      {item.kind === "serif" ? (
                        <div
                          className="rounded-2 mb-2 d-flex flex-column align-items-center justify-content-center border text-center"
                          style={{
                            height: "110px",
                            background: "var(--paper)",
                            color: "var(--ink)",
                          }}
                        >
                          <span className="brand fs-1 lh-1 mb-1">Aa</span>
                          <span className="small text-body-secondary">
                            Playfair Display
                          </span>
                        </div>
                      ) : item.kind === "swatch" ? (
                        <div
                          className="rounded-2 mb-2 p-2 d-flex flex-column align-items-center justify-content-center gap-2"
                          style={{
                            height: "110px",
                            background: "var(--paper)",
                            color: "var(--ink)",
                            border: "1px solid rgb(23 20 18 / 0.14)",
                          }}
                        >
                          <span
                            className="rounded-pill"
                            aria-hidden="true"
                            style={{
                              width: "48px",
                              height: "24px",
                              background: "var(--accent)",
                              border: "1px solid rgb(23 20 18 / 0.2)",
                            }}
                          />
                          <div className="d-flex align-items-center gap-2">
                            <code
                              className="small fw-semibold"
                              style={{ color: "var(--ink)" }}
                            >
                              {item.hex}
                            </code>
                            <button
                              type="button"
                              className="btn btn-outline-dark btn-sm rounded-pill px-2 py-0"
                              style={{ fontSize: "0.75rem" }}
                              onPointerDown={(event) => event.stopPropagation()}
                              onClick={() => handleCopyAccentCode(item.hex)}
                            >
                              {copiedHex ? "Copied" : "Copy"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <LandingTileImage image={item.image} lazy />
                      )}
                      <span className="small fw-semibold text-break d-block">
                        {item.label}
                      </span>
                    </DragTile>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-5">
        <div className="row g-4 align-items-stretch">
          <div className="col-12 col-lg-6">
            <div className="surface-card p-4 h-100 d-flex flex-column">
              <span className="badge text-bg-light border align-self-start mb-2">
                Board to theme
              </span>
              <h2 className="mb-2">Extract palettes into CSS variables</h2>
              <p className="text-body-secondary mb-3">
                Sample dominant colors from your moodboard images and export WCAG-checked
                CSS tokens in one click.
              </p>
              <div
                className="d-flex flex-wrap gap-2 mb-3"
                role="group"
                aria-label="Theme presets"
              >
                {THEME_PRESETS.map((preset, index) => (
                  <button
                    key={preset.name}
                    type="button"
                    className={`btn btn-sm rounded-pill px-3 ${
                      selectedPresetIndex === index ? "btn-dark" : "btn-outline-dark"
                    }`}
                    onClick={() => setSelectedPresetIndex(index)}
                    aria-pressed={selectedPresetIndex === index}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
              <pre
                className="p-3 rounded-3 mb-3 flex-grow-1"
                style={{
                  background: "var(--ink)",
                  color: "var(--paper)",
                  fontSize: "0.85rem",
                }}
              >
                <code>{cssSnippet}</code>
              </pre>
              <div>
                <Link to="/generate" className="btn btn-accent btn-sm px-3">
                  Try Board to Theme
                </Link>
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-6">
            <div
              className="surface-card p-4 h-100 d-flex flex-column justify-content-center"
              style={{
                background: previewSurfaceWhite ? "#ffffff" : activePreset.paper,
                color: activePreset.ink,
              }}
            >
              <span
                className="badge align-self-start mb-2"
                style={{ background: activePreset.primary, color: activePreset.ink }}
              >
                {activePreset.name}
              </span>
              <h3 className="h3 mb-2">Live token preview</h3>
              <p className="mb-4">
                Every swatch extracted from your board maps cleanly to paper, ink,
                primary, and accent tokens.
              </p>
              <div className="d-flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-sm rounded-pill px-3 fw-semibold"
                  style={{ background: activePreset.accent, color: activePreset.ink }}
                  onClick={() =>
                    setSelectedPresetIndex((prev) => (prev + 1) % THEME_PRESETS.length)
                  }
                >
                  Accent button
                </button>
                <button
                  type="button"
                  className="btn btn-sm rounded-pill px-3"
                  style={{
                    background: previewSurfaceWhite ? activePreset.paper : "#ffffff",
                    color: activePreset.ink,
                    border: `1px solid ${activePreset.ink}`,
                  }}
                  aria-pressed={previewSurfaceWhite}
                  onClick={() => setPreviewSurfaceWhite((prev) => !prev)}
                >
                  Surface card
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-5">
        <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-3">
          <div>
            <h2 className="mb-1">Community wall</h2>
            <p className="text-body-secondary mb-0">
              Discover public moodboards, follow creators, and remix boards into your
              studio.
            </p>
          </div>
          <Link to="/explore" className="btn btn-accent btn-sm px-3">
            Open Explore
          </Link>
        </div>

        {communityLoading ? (
          <div className="py-4 text-center" role="status" aria-live="polite">
            <div className="spinner-border text-dark" aria-hidden="true" />
            <p className="small mt-2 mb-0">Loading featured community boards...</p>
          </div>
        ) : communityError || communityBoards.length === 0 ? (
          <div className="surface-card p-4 text-center">
            <p className="fw-semibold mb-1">
              {communityError
                ? "Community wall is waiting on the server"
                : "No public boards published yet"}
            </p>
            <p className="small text-body-secondary mb-3">
              Visit Explore to browse, search, like, save, and remix public moodboards.
            </p>
            <Link to="/explore" className="btn btn-outline-dark btn-sm rounded-pill px-3">
              Go to Explore
            </Link>
          </div>
        ) : (
          <div className="row row-cols-1 row-cols-md-3 g-3">
            {communityBoards.map((board) => {
              const swatches = (board.items || [])
                .filter((item) => item.type === "swatch" && item.src)
                .slice(0, 4);
              return (
                <div className="col" key={board._id}>
                  <article className="surface-card p-3 h-100 d-flex flex-column">
                    <LandingTileImage
                      image={COMMUNITY_IMAGE_BY_CATEGORY[board.category]}
                      lazy
                    />
                    <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                      <span className="badge text-bg-light border text-uppercase">
                        {board.category}
                      </span>
                      <span className="small text-body-secondary">
                        ♥ {board.likesCount || 0}
                      </span>
                    </div>
                    <h3 className="h5 mb-1 text-break">{board.title}</h3>
                    <p className="small text-body-secondary mb-3">
                      By {board.owner?.name || "Creator"}
                    </p>
                    {swatches.length > 0 && (
                      <div className="d-flex gap-2 mb-3">
                        {swatches.map((swatch) => (
                          <span
                            key={swatch.id}
                            style={{
                              width: "24px",
                              height: "24px",
                              borderRadius: "6px",
                              backgroundColor: swatch.src,
                              border: "1px solid rgb(23 20 18 / 0.16)",
                            }}
                          />
                        ))}
                      </div>
                    )}
                    <div className="mt-auto">
                      <Link
                        to="/explore"
                        className="btn btn-outline-dark btn-sm rounded-pill px-3"
                      >
                        View on wall
                      </Link>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
