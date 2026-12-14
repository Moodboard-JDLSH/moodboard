import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  buildThemeTokens,
  extractBoardPalette,
  extractColorsFromLocalFile,
  formatCssVariables,
  getContrastRatio,
  getLuminance,
} from "./paletteExtractor";
import { fetchBoardForTheme, fetchSmartBoards } from "./smartApi";

export default function BoardToThemePanel({ initialBoardId = "" }) {
  const [boards, setBoards] = useState([]);
  const [boardsLoading, setBoardsLoading] = useState(true);
  const [boardsError, setBoardsError] = useState("");

  const [selectedBoardId, setSelectedBoardId] = useState(initialBoardId);
  const [boardData, setBoardData] = useState(null);
  const [includeSwatches, setIncludeSwatches] = useState(true);

  const [palette, setPalette] = useState([]);
  const [tokens, setTokens] = useState(() => buildThemeTokens([]));
  const [extracting, setExtracting] = useState(false);
  const [extractStats, setExtractStats] = useState(null);
  const [extractError, setExtractError] = useState("");
  const [sourceLabel, setSourceLabel] = useState("Moodboard");

  const [copiedHex, setCopiedHex] = useState("");
  const [copiedCss, setCopiedCss] = useState(false);

  const loadBoards = useCallback(async () => {
    setBoardsLoading(true);
    setBoardsError("");
    try {
      const data = await fetchSmartBoards();
      const list = data.boards || [];
      setBoards(list);
      if (list.length > 0) {
        setSelectedBoardId((prev) => {
          if (prev && list.some((entry) => entry._id === prev)) {
            return prev;
          }
          const withImages = list.find((entry) => entry.imageCount > 0);
          return (withImages || list[0])._id;
        });
      }
    } catch (err) {
      setBoardsError(err.message || "Unable to load your boards");
    } finally {
      setBoardsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  const runExtraction = useCallback(async (targetBoard, swatchesFlag) => {
    if (!targetBoard) {
      return;
    }
    setExtracting(true);
    setExtractError("");
    try {
      const result = await extractBoardPalette(targetBoard, {
        includeSwatches: swatchesFlag,
      });
      setPalette(result.palette);
      setTokens(buildThemeTokens(result.palette));
      setExtractStats({
        extractedImages: result.extractedImages,
        failedImages: result.failedImages,
      });
      setSourceLabel(targetBoard.title || "Moodboard");
    } catch (err) {
      setExtractError(err.message || "Unable to extract palette from board");
    } finally {
      setExtracting(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedBoardId) {
      setBoardData(null);
      return;
    }
    let active = true;
    async function loadSelected() {
      setExtracting(true);
      setExtractError("");
      try {
        const data = await fetchBoardForTheme(selectedBoardId);
        if (!active) {
          return;
        }
        setBoardData(data.board);
        await runExtraction(data.board, includeSwatches);
      } catch (err) {
        if (active) {
          setExtractError(err.message || "Unable to load selected board");
          setExtracting(false);
        }
      }
    }
    loadSelected();
    return () => {
      active = false;
    };
  }, [selectedBoardId, includeSwatches, runExtraction]);

  async function handleLocalFileUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    setExtracting(true);
    setExtractError("");
    try {
      const colors = await extractColorsFromLocalFile(file);
      const nextPalette = colors.map((entry) => ({
        hex: entry.hex,
        score: entry.count,
        source: "upload",
      }));
      setPalette(nextPalette);
      setTokens(buildThemeTokens(nextPalette));
      setExtractStats({ extractedImages: 1, failedImages: 0 });
      setSourceLabel(file.name);
    } catch (err) {
      setExtractError(err.message || "Could not read colors from image file");
    } finally {
      setExtracting(false);
    }
  }

  async function handleCopyHex(hex) {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      setTimeout(() => setCopiedHex(""), 1800);
    } catch {
      setCopiedHex("");
    }
  }

  const cssVariablesText = useMemo(
    () => formatCssVariables(tokens, palette, sourceLabel),
    [tokens, palette, sourceLabel],
  );

  async function handleCopyCss() {
    try {
      await navigator.clipboard.writeText(cssVariablesText);
      setCopiedCss(true);
      setTimeout(() => setCopiedCss(false), 2000);
    } catch {
      setExtractError("Clipboard copy failed. You can copy directly from the CSS block.");
    }
  }

  function handleDownloadCss() {
    const blob = new Blob([`${cssVariablesText}\n`], { type: "text/css;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "moodboard-theme.css";
    link.click();
    URL.revokeObjectURL(url);
  }

  const contrastRatio = getContrastRatio(tokens.ink, tokens.paper);
  const buttonTextColor = getLuminance(tokens.accent) > 0.45 ? "#171412" : "#ffffff";

  return (
    <div className="row g-4">
      <div className="col-12 col-lg-7">
        <div className="surface-card p-4 h-100">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <div>
              <h2 className="h4 mb-1">Board to Theme</h2>
              <p className="small text-body-secondary mb-0">
                Extract dominant colors from board images and export ready-to-use CSS
                variables.
              </p>
            </div>
            {boardData && (
              <Link
                to={`/editor/${boardData._id}`}
                className="btn btn-outline-dark btn-sm rounded-pill px-3"
              >
                Open board
              </Link>
            )}
          </div>

          {boardsError && (
            <div
              className="alert alert-danger d-flex align-items-center justify-content-between gap-2 py-2"
              role="alert"
            >
              <span>{boardsError}</span>
              <button
                type="button"
                className="btn btn-sm btn-outline-dark rounded-pill"
                onClick={loadBoards}
              >
                Retry
              </button>
            </div>
          )}

          <div className="row g-3 align-items-end mb-3">
            <div className="col-12 col-md-7">
              <label
                htmlFor="smart-board-select"
                className="form-label fw-semibold small"
              >
                Choose a moodboard
              </label>
              <select
                id="smart-board-select"
                className="form-select"
                value={selectedBoardId}
                onChange={(event) => setSelectedBoardId(event.target.value)}
                disabled={boardsLoading || boards.length === 0}
              >
                {boards.length === 0 ? (
                  <option value="">No boards available yet</option>
                ) : (
                  boards.map((entry) => (
                    <option key={entry._id} value={entry._id}>
                      {entry.title} ({entry.imageCount} img, {entry.swatchCount} swatch)
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="col-12 col-md-5">
              <label htmlFor="smart-local-image" className="form-label fw-semibold small">
                Or sample a local image
              </label>
              <input
                id="smart-local-image"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="form-control form-control-sm"
                onChange={handleLocalFileUpload}
              />
            </div>
          </div>

          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
            <div className="form-check">
              <input
                id="smart-include-swatches"
                type="checkbox"
                className="form-check-input"
                checked={includeSwatches}
                onChange={(event) => setIncludeSwatches(event.target.checked)}
              />
              <label htmlFor="smart-include-swatches" className="form-check-label small">
                Include board swatches & note colors alongside images
              </label>
            </div>

            {boardData && (
              <button
                type="button"
                className="btn btn-outline-dark btn-sm rounded-pill px-3"
                onClick={() => runExtraction(boardData, includeSwatches)}
                disabled={extracting}
              >
                {extracting ? "Extracting..." : "Re-extract"}
              </button>
            )}
          </div>

          {extractError && (
            <div className="alert alert-danger py-2" role="alert">
              {extractError}
            </div>
          )}

          {boardsLoading || extracting ? (
            <div className="py-4 text-center" role="status" aria-live="polite">
              <div className="spinner-border text-dark" aria-hidden="true" />
              <p className="small mt-2 mb-0">Analyzing board images...</p>
            </div>
          ) : palette.length === 0 ? (
            <div
              className="p-4 text-center rounded-3 border"
              style={{ background: "var(--paper)" }}
            >
              <p className="fw-semibold mb-1">No image colors found on this board</p>
              <p className="small text-body-secondary mb-3">
                Add images or swatches to a board in the editor, or pick a local image
                above to extract a palette.
              </p>
              <Link to="/editor" className="btn btn-accent btn-sm px-3">
                Open board editor
              </Link>
            </div>
          ) : (
            <>
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                <h3 className="h6 mb-0">Extracted palette ({palette.length} colors)</h3>
                {extractStats && (
                  <span className="small text-body-secondary">
                    Sampled {extractStats.extractedImages}{" "}
                    {extractStats.extractedImages === 1 ? "image" : "images"}
                    {extractStats.failedImages > 0
                      ? ` (${extractStats.failedImages} unreachable)`
                      : ""}
                  </span>
                )}
              </div>

              <div className="row row-cols-2 row-cols-sm-3 g-2 mb-4">
                {palette.map((entry) => (
                  <div className="col" key={entry.hex}>
                    <div className="smart-swatch-btn h-100 d-flex flex-column justify-content-between">
                      <button
                        type="button"
                        className="btn p-0 border-0 text-start w-100"
                        onClick={() => handleCopyHex(entry.hex)}
                        aria-label={`Copy ${entry.hex}`}
                      >
                        <div
                          className="smart-swatch-color mb-2"
                          style={{ backgroundColor: entry.hex }}
                        />
                        <div className="d-flex align-items-center justify-content-between gap-1">
                          <span className="small fw-semibold">
                            {entry.hex.toUpperCase()}
                          </span>
                          <span className="small text-body-secondary">
                            {copiedHex === entry.hex ? "Copied" : entry.source}
                          </span>
                        </div>
                      </button>
                      <div className="d-flex flex-wrap gap-1 mt-2">
                        <button
                          type="button"
                          className="btn btn-outline-dark btn-sm py-0 px-2"
                          style={{ fontSize: "0.7rem" }}
                          onClick={() =>
                            setTokens((prev) => ({ ...prev, paper: entry.hex }))
                          }
                        >
                          Bg
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-dark btn-sm py-0 px-2"
                          style={{ fontSize: "0.7rem" }}
                          onClick={() =>
                            setTokens((prev) => ({ ...prev, primary: entry.hex }))
                          }
                        >
                          Primary
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-dark btn-sm py-0 px-2"
                          style={{ fontSize: "0.7rem" }}
                          onClick={() =>
                            setTokens((prev) => ({ ...prev, accent: entry.hex }))
                          }
                        >
                          Accent
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-2 border-top">
            <span className="small text-body-secondary">
              Ink / Background contrast: <strong>{contrastRatio.toFixed(2)}:1</strong>{" "}
              {contrastRatio >= 4.5 ? "(WCAG AA Pass)" : "(Adjust Bg or Ink for AA)"}
            </span>
            <div className="d-flex gap-2 align-items-center">
              <label htmlFor="smart-ink-picker" className="small fw-semibold mb-0">
                Ink
              </label>
              <input
                id="smart-ink-picker"
                type="color"
                className="form-control form-control-color"
                value={tokens.ink}
                onChange={(event) =>
                  setTokens((prev) => ({ ...prev, ink: event.target.value }))
                }
                aria-label="Theme ink color"
              />
              <label htmlFor="smart-paper-picker" className="small fw-semibold mb-0">
                Paper
              </label>
              <input
                id="smart-paper-picker"
                type="color"
                className="form-control form-control-color"
                value={tokens.paper}
                onChange={(event) =>
                  setTokens((prev) => ({ ...prev, paper: event.target.value }))
                }
                aria-label="Theme paper background color"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="col-12 col-lg-5 d-flex flex-column gap-4">
        <div className="surface-card p-4">
          <h3 className="h5 mb-3">Live theme preview</h3>
          <div
            className="p-4 border"
            style={{
              backgroundColor: tokens.paper,
              color: tokens.ink,
              borderRadius: "var(--radius)",
              borderColor: tokens.muted,
            }}
          >
            <span
              className="badge mb-2"
              style={{
                backgroundColor: tokens.primary,
                color: getLuminance(tokens.primary) > 0.45 ? "#171412" : "#ffffff",
              }}
            >
              Palette preview
            </span>
            <h4 className="h4 mb-2" style={{ fontFamily: "Playfair Display, serif" }}>
              {sourceLabel}
            </h4>
            <p className="small mb-3">
              Warm editorial surfaces, balanced contrast, and cohesive accent tokens
              derived from your board.
            </p>
            <div className="d-flex flex-wrap gap-2">
              <span
                className="btn btn-sm rounded-pill px-3 fw-semibold"
                style={{
                  backgroundColor: tokens.accent,
                  color: buttonTextColor,
                }}
              >
                Primary action
              </span>
              <span
                className="btn btn-sm rounded-pill px-3"
                style={{
                  border: `1px solid ${tokens.ink}`,
                  color: tokens.ink,
                  backgroundColor: tokens.surface,
                }}
              >
                Secondary
              </span>
            </div>
          </div>
        </div>

        <div className="surface-card p-4 flex-grow-1 d-flex flex-column">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <h3 className="h5 mb-0">CSS variables</h3>
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-accent btn-sm px-3"
                onClick={handleCopyCss}
              >
                {copiedCss ? "Copied CSS" : "Copy CSS"}
              </button>
              <button
                type="button"
                className="btn btn-outline-dark btn-sm rounded-pill px-3"
                onClick={handleDownloadCss}
              >
                Download
              </button>
            </div>
          </div>
          <pre className="smart-css-output flex-grow-1">
            <code>{cssVariablesText}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
