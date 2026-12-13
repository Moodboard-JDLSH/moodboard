import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useBoardCollab } from "../../shared/collabSocket";
import BoardCanvas from "./BoardCanvas";
import BoardListPage from "./BoardListPage";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  NOTE_COLORS,
  SWATCH_PRESETS,
} from "./constants";
import { fetchLinkPreview, getBoard, updateBoard, uploadBoardImage } from "./editorApi";
import SidebarPanels from "./SidebarPanels";
import Toolbar from "./Toolbar";

function createItemId(prefix) {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

function getNextZ(items) {
  return items.reduce((max, item) => Math.max(max, item.z || 0), 0) + 1;
}

function normalizeLayers(items) {
  const ordered = [...items].sort((a, b) => (a.z || 0) - (b.z || 0));
  return ordered.map((item, idx) => ({ ...item, z: idx + 1 }));
}

function loadNaturalImageSize(url) {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      const ratio = img.naturalWidth > 0 ? img.naturalHeight / img.naturalWidth : 0.75;
      const width = 260;
      const height = Math.max(120, Math.min(420, Math.round(width * ratio)));
      resolve({ width, height });
    };
    img.onerror = () => resolve({ width: 260, height: 200 });
    img.src = url;
  });
}

export default function EditorPage() {
  const { boardId } = useParams();

  if (!boardId) {
    return <BoardListPage />;
  }

  return <BoardEditorWorkspace key={boardId} boardId={boardId} />;
}

function BoardEditorWorkspace({ boardId }) {
  const canvasRef = useRef(null);
  const autosaveTimerRef = useRef(null);
  const dirtyRef = useRef(false);
  const revisionRef = useRef(0);
  const localEditSeqRef = useRef(0);
  const lastSyncedSeqRef = useRef(0);

  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");

  const [history, setHistory] = useState({ past: [], present: [], future: [] });
  const [selectedId, setSelectedId] = useState(null);
  const [zoom, setZoom] = useState(1);

  const [saveState, setSaveState] = useState("saved");
  const [saveError, setSaveError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);

  const items = history.present;
  const canEdit = board?.myRole === "owner" || board?.myRole === "editor";

  const handleRemoteItems = useCallback((remoteItems) => {
    setHistory((prev) => ({
      ...prev,
      present: remoteItems,
    }));
  }, []);

  const handleTeamUpdated = useCallback(async () => {
    try {
      const data = await getBoard(boardId);
      setBoard(data.board);
    } catch {
      return;
    }
  }, [boardId]);

  const { presence, cursors, emitItems, emitCursor } = useBoardCollab({
    boardId: board?._id,
    enabled: Boolean(board),
    onRemoteItems: handleRemoteItems,
    onTeamUpdated: handleTeamUpdated,
  });

  useEffect(() => {
    if (localEditSeqRef.current > lastSyncedSeqRef.current) {
      lastSyncedSeqRef.current = localEditSeqRef.current;
      emitItems(items);
    }
  }, [emitItems, items]);

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedId) || null,
    [items, selectedId],
  );

  const fetchBoard = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await getBoard(boardId);
      setBoard(data.board);
      setHistory({
        past: [],
        present: data.board.items || [],
        future: [],
      });
      dirtyRef.current = false;
      setSaveState("saved");
      setSaveError("");
    } catch (err) {
      setLoadError(err.message || "Unable to load board");
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  useEffect(() => {
    fetchBoard();
  }, [fetchBoard]);

  const commitItems = useCallback((updater) => {
    revisionRef.current += 1;
    localEditSeqRef.current += 1;
    dirtyRef.current = true;
    setSaveState("dirty");
    setHistory((prev) => {
      const nextPresent = typeof updater === "function" ? updater(prev.present) : updater;
      const nextPast = [...prev.past.slice(-49), prev.present];
      return {
        past: nextPast,
        present: nextPresent,
        future: [],
      };
    });
  }, []);

  const persistChanges = useCallback(
    async (currentBoard, currentItems) => {
      if (!currentBoard || !canEdit) {
        return;
      }
      const targetRevision = revisionRef.current;
      setSaveState("saving");
      setSaveError("");
      try {
        const payload = {
          title: currentBoard.title,
          category: currentBoard.category,
          tags: currentBoard.tags || [],
          items: currentItems,
        };
        if (currentBoard.myRole === "owner") {
          payload.visibility = currentBoard.visibility;
        }
        await updateBoard(currentBoard._id, payload);
        if (revisionRef.current === targetRevision) {
          dirtyRef.current = false;
          setSaveState("saved");
        } else {
          dirtyRef.current = true;
          setSaveState("dirty");
        }
      } catch (err) {
        setSaveState("error");
        setSaveError(err.message || "Autosave failed");
      }
    },
    [canEdit],
  );

  useEffect(() => {
    if (!dirtyRef.current || !board || !canEdit) {
      return undefined;
    }

    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }

    autosaveTimerRef.current = setTimeout(() => {
      persistChanges(board, items);
    }, 900);

    return () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }
    };
  }, [board, canEdit, items, persistChanges]);

  const handleUndo = useCallback(() => {
    if (!canEdit) {
      return;
    }
    setHistory((prev) => {
      if (prev.past.length === 0) {
        return prev;
      }
      const previous = prev.past[prev.past.length - 1];
      revisionRef.current += 1;
      localEditSeqRef.current += 1;
      dirtyRef.current = true;
      setSaveState("dirty");
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future],
      };
    });
  }, [canEdit]);

  const handleRedo = useCallback(() => {
    if (!canEdit) {
      return;
    }
    setHistory((prev) => {
      if (prev.future.length === 0) {
        return prev;
      }
      const [next, ...rest] = prev.future;
      revisionRef.current += 1;
      localEditSeqRef.current += 1;
      dirtyRef.current = true;
      setSaveState("dirty");
      return {
        past: [...prev.past, prev.present],
        present: next,
        future: rest,
      };
    });
  }, [canEdit]);

  const handleChangeItem = useCallback(
    (itemId, patch) => {
      if (!canEdit) {
        return;
      }
      commitItems((prev) =>
        prev.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
      );
    },
    [canEdit, commitItems],
  );

  const handleDeleteItem = useCallback(
    (itemId) => {
      if (!canEdit) {
        return;
      }
      commitItems((prev) => prev.filter((item) => item.id !== itemId));
      setSelectedId((curr) => (curr === itemId ? null : curr));
    },
    [canEdit, commitItems],
  );

  const handleDuplicateItem = useCallback(
    (itemId) => {
      if (!canEdit) {
        return;
      }
      const source = items.find((item) => item.id === itemId);
      if (!source) {
        return;
      }
      const copy = {
        ...source,
        id: createItemId(source.type),
        x: (source.x || 0) + 28,
        y: (source.y || 0) + 28,
        z: getNextZ(items),
      };
      commitItems((prev) => [...prev, copy]);
      setSelectedId(copy.id);
    },
    [canEdit, commitItems, items],
  );

  const handleReorderLayer = useCallback(
    (itemId, direction) => {
      if (!canEdit) {
        return;
      }
      commitItems((prev) => {
        const ordered = normalizeLayers(prev);
        const index = ordered.findIndex((item) => item.id === itemId);
        if (index === -1) {
          return prev;
        }
        const swapIndex = direction === "forward" ? index + 1 : index - 1;
        if (swapIndex < 0 || swapIndex >= ordered.length) {
          return prev;
        }
        const next = [...ordered];
        const temp = next[index];
        next[index] = next[swapIndex];
        next[swapIndex] = temp;
        return next.map((item, idx) => ({ ...item, z: idx + 1 }));
      });
    },
    [canEdit, commitItems],
  );

  function addItem(item) {
    setActionError("");
    const offset = (items.length % 6) * 26;
    const created = {
      x: 60 + offset,
      y: 60 + offset,
      rotation: 0,
      z: getNextZ(items),
      ...item,
    };
    commitItems((prev) => [...prev, created]);
    setSelectedId(created.id);
  }

  function handleAddNote() {
    const color = NOTE_COLORS[items.length % NOTE_COLORS.length];
    addItem({
      id: createItemId("note"),
      type: "note",
      src: color,
      text: "New idea or studio note",
      width: 220,
      height: 160,
    });
  }

  function handleAddText() {
    addItem({
      id: createItemId("text"),
      type: "text",
      src: "",
      text: "Editorial heading",
      width: 260,
      height: 110,
    });
  }

  function handleAddSwatch() {
    const preset = SWATCH_PRESETS[items.length % SWATCH_PRESETS.length];
    addItem({
      id: createItemId("swatch"),
      type: "swatch",
      src: preset.hex,
      text: preset.label,
      width: 160,
      height: 170,
    });
  }

  async function handleUploadFile(file) {
    if (!canEdit) {
      return;
    }
    setActionError("");

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setActionError("Please upload a PNG, JPEG, WebP, or GIF image.");
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setActionError("Image must be 5 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const uploaded = await uploadBoardImage(file, board._id);
      const dims = await loadNaturalImageSize(uploaded.url);
      addItem({
        id: createItemId("image"),
        type: "image",
        src: uploaded.url,
        text: file.name.replace(/\.[^.]+$/, "").slice(0, 80),
        width: dims.width,
        height: dims.height,
      });
    } catch (err) {
      setActionError(err.message || "Unable to upload image");
    } finally {
      setUploading(false);
    }
  }

  async function handleAddLink(url) {
    if (!canEdit) {
      return false;
    }
    setActionError("");
    setPreviewLoading(true);
    try {
      const data = await fetchLinkPreview(url);
      const preview = data.preview;
      const summary = preview.description
        ? `${preview.title} — ${preview.description}`
        : preview.title;

      addItem({
        id: createItemId("link"),
        type: "link",
        src: preview.url,
        text: summary.slice(0, 300),
        width: 260,
        height: 150,
      });
      return true;
    } catch (err) {
      setActionError(err.message || "Unable to preview link");
      return false;
    } finally {
      setPreviewLoading(false);
    }
  }

  function handleUpdateBoardMeta(metaPatch) {
    if (!canEdit) {
      return;
    }
    revisionRef.current += 1;
    dirtyRef.current = true;
    setSaveState("dirty");
    setBoard((prev) => (prev ? { ...prev, ...metaPatch } : prev));
  }

  function handleExportPng() {
    setActionError("");
    if (!canvasRef.current) {
      return;
    }
    const slug =
      (board?.title || "moodboard")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "moodboard";
    const result = canvasRef.current.exportPng(`${slug}.png`);
    if (!result.ok && result.error) {
      setActionError(result.error);
    }
  }

  if (loading) {
    return (
      <section className="py-5 text-center" role="status" aria-live="polite">
        <div className="spinner-border text-dark" aria-hidden="true" />
        <p className="mt-3 mb-0">Loading canvas...</p>
      </section>
    );
  }

  if (loadError || !board) {
    return (
      <section className="py-5 text-center">
        <div className="surface-card p-4 mx-auto" style={{ maxWidth: "480px" }}>
          <h1 className="h3 mb-2">Could not open board</h1>
          <p className="text-body-secondary mb-3">
            {loadError || "This board may have been removed or is private."}
          </p>
          <div className="d-flex justify-content-center gap-2">
            <Link to="/boards" className="btn btn-accent">
              Back to boards
            </Link>
            <button
              type="button"
              className="btn btn-outline-dark rounded-pill"
              onClick={fetchBoard}
            >
              Retry
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-2">
      <Toolbar
        board={board}
        canEdit={canEdit}
        presence={presence}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        zoom={zoom}
        saveState={saveState}
        saveError={saveError}
        uploading={uploading}
        previewLoading={previewLoading}
        onAddNote={handleAddNote}
        onAddText={handleAddText}
        onAddSwatch={handleAddSwatch}
        onUploadFile={handleUploadFile}
        onAddLink={handleAddLink}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onZoomChange={setZoom}
        onResetView={() => canvasRef.current?.resetView()}
        onManualSave={() => persistChanges(board, items)}
        onExportPng={handleExportPng}
      />

      {actionError && (
        <div
          className="alert alert-warning d-flex align-items-center justify-content-between py-2 mb-3"
          role="alert"
        >
          <span>{actionError}</span>
          <button
            type="button"
            className="btn-close"
            aria-label="Dismiss error"
            onClick={() => setActionError("")}
          />
        </div>
      )}

      <div className="row g-3 align-items-stretch">
        <div className="col-12 col-lg-8 col-xl-9">
          <BoardCanvas
            ref={canvasRef}
            items={items}
            selectedId={selectedId}
            canEdit={canEdit}
            zoom={zoom}
            cursors={cursors}
            onZoomChange={setZoom}
            onSelect={setSelectedId}
            onChangeItem={handleChangeItem}
            onDeleteSelected={() => selectedId && handleDeleteItem(selectedId)}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onDropImageFile={handleUploadFile}
            onCursorMove={emitCursor}
          />
        </div>
        <div className="col-12 col-lg-4 col-xl-3">
          <SidebarPanels
            board={board}
            items={items}
            selectedItem={selectedItem}
            canEdit={canEdit}
            onSelectItem={setSelectedId}
            onUpdateItem={handleChangeItem}
            onDeleteItem={handleDeleteItem}
            onDuplicateItem={handleDuplicateItem}
            onReorderLayer={handleReorderLayer}
            onUpdateBoardMeta={handleUpdateBoardMeta}
          />
        </div>
      </div>
    </section>
  );
}
