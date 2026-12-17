import { useRef, useState } from "react";

const MIN_CROP_SIZE = 0.08;
const DEFAULT_CROP = { x: 0, y: 0, width: 1, height: 1 };

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export default function ImageCropOverlay({ item, onApply, onCancel }) {
  const stageRef = useRef(null);
  const dragStateRef = useRef(null);

  const [crop, setCrop] = useState(() =>
    item?.crop
      ? {
          x: item.crop.x ?? 0,
          y: item.crop.y ?? 0,
          width: item.crop.width ?? 1,
          height: item.crop.height ?? 1,
        }
      : DEFAULT_CROP,
  );

  function startDrag(event, mode) {
    event.preventDefault();
    event.stopPropagation();
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    dragStateRef.current = {
      mode,
      startX: event.clientX,
      startY: event.clientY,
      rect,
      initialCrop: { ...crop },
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event) {
    const state = dragStateRef.current;
    if (!state) {
      return;
    }
    const dx = (event.clientX - state.startX) / state.rect.width;
    const dy = (event.clientY - state.startY) / state.rect.height;
    const start = state.initialCrop;

    if (state.mode === "move") {
      const nextX = clamp(start.x + dx, 0, 1 - start.width);
      const nextY = clamp(start.y + dy, 0, 1 - start.height);
      setCrop({
        x: nextX,
        y: nextY,
        width: start.width,
        height: start.height,
      });
      return;
    }

    let left = start.x;
    let top = start.y;
    let right = start.x + start.width;
    let bottom = start.y + start.height;

    if (state.mode.includes("w")) {
      left = clamp(start.x + dx, 0, right - MIN_CROP_SIZE);
    }
    if (state.mode.includes("e")) {
      right = clamp(start.x + start.width + dx, left + MIN_CROP_SIZE, 1);
    }
    if (state.mode.includes("n")) {
      top = clamp(start.y + dy, 0, bottom - MIN_CROP_SIZE);
    }
    if (state.mode.includes("s")) {
      bottom = clamp(start.y + start.height + dy, top + MIN_CROP_SIZE, 1);
    }

    setCrop({
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    });
  }

  function stopDrag(event) {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    }
  }

  function handleApply() {
    const isFull =
      crop.x <= 0.005 && crop.y <= 0.005 && crop.width >= 0.99 && crop.height >= 0.99;
    onApply(
      isFull
        ? null
        : {
            x: Math.round(crop.x * 10000) / 10000,
            y: Math.round(crop.y * 10000) / 10000,
            width: Math.round(crop.width * 10000) / 10000,
            height: Math.round(crop.height * 10000) / 10000,
          },
    );
  }

  return (
    <div
      className="editor-crop-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Crop image"
    >
      <div
        ref={stageRef}
        className="editor-crop-stage"
        onPointerMove={handlePointerMove}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
      >
        <img
          src={item.src}
          alt={item.text || "Crop preview"}
          className="editor-crop-img"
        />
        <div
          className="editor-crop-box"
          style={{
            left: `${crop.x * 100}%`,
            top: `${crop.y * 100}%`,
            width: `${crop.width * 100}%`,
            height: `${crop.height * 100}%`,
          }}
          onPointerDown={(e) => startDrag(e, "move")}
        >
          {["nw", "n", "ne", "e", "se", "s", "sw", "w"].map((dir) => (
            <div
              key={dir}
              role="slider"
              tabIndex={0}
              aria-label={`Resize crop ${dir}`}
              aria-valuetext={`${Math.round(crop.width * 100)}% by ${Math.round(
                crop.height * 100,
              )}%`}
              className={`editor-crop-handle editor-crop-handle-${dir}`}
              onPointerDown={(e) => startDrag(e, dir)}
            />
          ))}
        </div>
      </div>

      <div className="d-flex flex-wrap justify-content-center gap-2 mt-3">
        <button
          type="button"
          className="btn btn-light btn-sm rounded-pill px-3"
          onClick={() => setCrop(DEFAULT_CROP)}
        >
          Reset crop
        </button>
        <button
          type="button"
          className="btn btn-outline-light btn-sm rounded-pill px-3"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-accent btn-sm px-4"
          onClick={handleApply}
        >
          Apply crop
        </button>
      </div>
    </div>
  );
}
