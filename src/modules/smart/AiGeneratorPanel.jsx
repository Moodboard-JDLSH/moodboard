import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchSmartStatus, generateAiBoard } from "./smartApi";

const CATEGORY_OPTIONS = [
  { value: "uiux", label: "UI/UX" },
  { value: "fashion", label: "Fashion" },
  { value: "styling", label: "Styling" },
  { value: "interior", label: "Interior" },
  { value: "vision", label: "Vision board" },
];

const EXAMPLE_PROMPTS = [
  "Editorial fashion capsule in oatmeal linen, olive wool, and brushed brass",
  "Warm sunlit Mediterranean courtyard with terracotta plaster and woven rattan",
  "Minimalist UI/UX design system built on warm paper, deep ink, and coral accents",
  "Calm morning studio vision board with analog photography and tactile paper",
];

export default function AiGeneratorPanel() {
  const [statusLoading, setStatusLoading] = useState(true);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const [prompt, setPrompt] = useState("");
  const [category, setCategory] = useState("uiux");
  const [visibility, setVisibility] = useState("private");
  const [generating, setGenerating] = useState(false);

  const [fallbackMessage, setFallbackMessage] = useState("");
  const [error, setError] = useState("");
  const [generatedBoard, setGeneratedBoard] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadStatus() {
      setStatusLoading(true);
      try {
        const data = await fetchSmartStatus();
        if (active) {
          setAiConfigured(Boolean(data.aiConfigured));
          setStatusMessage(data.message || "");
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to check AI generator availability");
        }
      } finally {
        if (active) {
          setStatusLoading(false);
        }
      }
    }
    loadStatus();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setFallbackMessage("");
    setGeneratedBoard(null);

    const trimmed = prompt.trim();
    if (trimmed.length < 3) {
      setError("Please describe your moodboard idea (at least 3 characters).");
      return;
    }

    setGenerating(true);
    try {
      const data = await generateAiBoard({
        prompt: trimmed,
        category,
        visibility,
      });
      if (!data.available || !data.board) {
        setFallbackMessage(
          data.message ||
            "AI board generation is currently unavailable because no API key is set on the server.",
        );
        return;
      }
      setGeneratedBoard(data.board);
    } catch (err) {
      setError(err.message || "Unable to generate board");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="row g-4">
      <div className="col-12 col-lg-7">
        <div className="surface-card p-4 h-100">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <div>
              <h2 className="h4 mb-1">AI Board Generator</h2>
              <p className="small text-body-secondary mb-0">
                Turn a creative brief into a starter board with curated swatches, notes,
                and tags.
              </p>
            </div>
            {!statusLoading && (
              <span
                className={`badge border ${
                  aiConfigured ? "text-bg-dark" : "text-bg-light"
                }`}
              >
                {aiConfigured ? "API key active" : "Fallback mode"}
              </span>
            )}
          </div>

          {!statusLoading && !aiConfigured && (
            <div className="alert alert-warning py-2" role="status">
              <div className="fw-semibold small mb-1">No AI API key configured</div>
              <p className="small mb-0">
                {statusMessage ||
                  "Set GEMINI_API_KEY (or OPENAI_API_KEY) in server/.env to enable AI generation. You can still submit to test the server fallback or create a board manually."}
              </p>
            </div>
          )}

          {error && (
            <div className="alert alert-danger py-2" role="alert">
              {error}
            </div>
          )}

          {fallbackMessage && (
            <div className="alert alert-info py-3" role="status">
              <div className="fw-semibold mb-1">Graceful fallback</div>
              <p className="small mb-2">{fallbackMessage}</p>
              <Link to="/editor" className="btn btn-accent btn-sm px-3">
                Start a board manually
              </Link>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label htmlFor="ai-board-prompt" className="form-label fw-semibold">
                Creative brief
              </label>
              <textarea
                id="ai-board-prompt"
                rows={4}
                className="form-control"
                placeholder="Describe colors, textures, mood, and references you want on your board..."
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                maxLength={500}
                disabled={generating}
                required
              />
              <div className="form-text text-end">{prompt.length}/500</div>
            </div>

            <div className="mb-3">
              <span className="small text-body-secondary d-block mb-2">
                Try an example brief:
              </span>
              <div className="d-flex flex-wrap gap-2">
                {EXAMPLE_PROMPTS.map((example) => (
                  <button
                    key={example}
                    type="button"
                    className="smart-prompt-chip"
                    onClick={() => setPrompt(example)}
                    disabled={generating}
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>

            <div className="row g-3 align-items-end mb-4">
              <div className="col-6">
                <label
                  htmlFor="ai-board-category"
                  className="form-label fw-semibold small"
                >
                  Category
                </label>
                <select
                  id="ai-board-category"
                  className="form-select"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  disabled={generating}
                >
                  {CATEGORY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-6">
                <label
                  htmlFor="ai-board-visibility"
                  className="form-label fw-semibold small"
                >
                  Visibility
                </label>
                <select
                  id="ai-board-visibility"
                  className="form-select"
                  value={visibility}
                  onChange={(event) => setVisibility(event.target.value)}
                  disabled={generating}
                >
                  <option value="private">Private</option>
                  <option value="public">Public</option>
                </select>
              </div>
            </div>

            <div className="d-flex flex-wrap gap-2">
              <button type="submit" className="btn btn-accent px-4" disabled={generating}>
                {generating ? "Generating..." : "Generate moodboard"}
              </button>
              <Link to="/boards" className="btn btn-outline-dark rounded-pill px-3">
                View my boards
              </Link>
            </div>
          </form>
        </div>
      </div>

      <div className="col-12 col-lg-5">
        <div className="surface-card p-4 h-100 d-flex flex-column">
          <h3 className="h5 mb-3">Generated board</h3>
          {generating ? (
            <div className="py-5 text-center my-auto" role="status" aria-live="polite">
              <div className="spinner-border text-dark" aria-hidden="true" />
              <p className="small mt-2 mb-0">Composing swatches and notes...</p>
            </div>
          ) : generatedBoard ? (
            <div className="d-flex flex-column gap-3">
              <div>
                <span className="badge text-bg-light border text-uppercase mb-2">
                  {generatedBoard.category}
                </span>
                <h4 className="h4 mb-1">{generatedBoard.title}</h4>
                <p className="small text-body-secondary mb-0">
                  {(generatedBoard.items || []).length} items created in your workspace.
                </p>
              </div>

              {(generatedBoard.tags || []).length > 0 && (
                <div className="d-flex flex-wrap gap-1">
                  {generatedBoard.tags.map((tag) => (
                    <span
                      key={tag}
                      className="small px-2 py-1 rounded-pill"
                      style={{ background: "var(--paper)" }}
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="d-flex flex-wrap gap-2">
                {(generatedBoard.items || [])
                  .filter((item) => item.type === "swatch")
                  .map((swatch) => (
                    <div key={swatch.id} className="text-center">
                      <div
                        style={{
                          width: "48px",
                          height: "48px",
                          borderRadius: "8px",
                          backgroundColor: swatch.src,
                          border: "1px solid rgb(23 20 18 / 0.16)",
                        }}
                      />
                      <span className="small d-block mt-1">{swatch.src}</span>
                    </div>
                  ))}
              </div>

              <div className="d-grid gap-2 mt-2">
                <Link to={`/editor/${generatedBoard._id}`} className="btn btn-accent">
                  Open in editor
                </Link>
              </div>
            </div>
          ) : (
            <div
              className="p-4 text-center rounded-3 my-auto border"
              style={{ background: "var(--paper)" }}
            >
              <p className="fw-semibold mb-1">Ready when you are</p>
              <p className="small text-body-secondary mb-0">
                Enter a creative brief on the left to generate a structured moodboard with
                color swatches and creative direction notes.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
