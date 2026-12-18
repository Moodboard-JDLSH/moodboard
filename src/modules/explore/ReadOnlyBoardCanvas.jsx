import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Group, Image as KonvaImage, Layer, Rect, Shape, Stage, Text } from "react-konva";

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.15;
const DEFAULT_BG = "#f7f3ec";
const INK = "#171412";
const ACCENT = "#ff6b57";
const WHITE = "#ffffff";

function isGifSource(src) {
  if (!src) {
    return false;
  }
  const lower = src.toLowerCase();
  if (lower.startsWith("data:image/gif")) {
    return true;
  }
  return /\.gif($|[?#])/.test(lower);
}

function isStickerItem(item) {
  if (!item || item.type !== "image") {
    return false;
  }
  return (
    String(item.id || "").startsWith("sticker-") ||
    String(item.src || "").startsWith("data:image/svg+xml;charset=utf-8,")
  );
}

function getNaturalSize(source) {
  if (!source) {
    return { width: 0, height: 0 };
  }
  return {
    width: source.naturalWidth || source.videoWidth || source.width || 0,
    height: source.naturalHeight || source.videoHeight || source.height || 0,
  };
}

function useReadOnlyKonvaImage(src, imageNodeRef) {
  const [state, setState] = useState({ image: null, failed: false });

  useEffect(() => {
    if (!src) {
      setState({ image: null, failed: false });
      return undefined;
    }

    let cancelled = false;
    let decoder = null;
    let frameTimer = null;
    let rafId = null;
    let animCanvas = null;
    const abortController = new AbortController();

    const img = new window.Image();
    if (src.startsWith("http://") || src.startsWith("https://")) {
      img.crossOrigin = "anonymous";
    }

    img.onload = () => {
      if (!cancelled) {
        setState((prev) => (prev.image ? prev : { image: img, failed: false }));
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setState({ image: null, failed: true });
      }
    };
    img.src = src;

    async function startGifPlayback() {
      if (
        !isGifSource(src) ||
        typeof window.ImageDecoder !== "function" ||
        typeof document === "undefined"
      ) {
        return;
      }

      try {
        const supported = await window.ImageDecoder.isTypeSupported("image/gif");
        if (!supported || cancelled) {
          return;
        }
        const response = await fetch(src, { signal: abortController.signal });
        if (!response.ok || !response.body || cancelled) {
          return;
        }

        decoder = new window.ImageDecoder({
          data: response.body,
          type: "image/gif",
        });
        await decoder.tracks.ready;
        const track = decoder.tracks.selectedTrack;
        if (!track || track.frameCount <= 1 || cancelled) {
          decoder.close();
          decoder = null;
          return;
        }

        animCanvas = document.createElement("canvas");
        const ctx = animCanvas.getContext("2d");
        if (!ctx) {
          decoder.close();
          decoder = null;
          return;
        }

        let frameIndex = 0;

        const renderNextFrame = async () => {
          if (cancelled || !decoder) {
            return;
          }
          try {
            const result = await decoder.decode({ frameIndex });
            if (cancelled) {
              result.image.close();
              return;
            }
            const frame = result.image;
            const fw = frame.displayWidth || frame.codedWidth || 1;
            const fh = frame.displayHeight || frame.codedHeight || 1;
            if (animCanvas.width !== fw || animCanvas.height !== fh) {
              animCanvas.width = fw;
              animCanvas.height = fh;
            }
            ctx.clearRect(0, 0, fw, fh);
            ctx.drawImage(frame, 0, 0, fw, fh);
            const delayMs = Math.max(20, Math.round((frame.duration || 100000) / 1000));
            frame.close();

            if (frameIndex === 0) {
              setState({ image: animCanvas, failed: false });
            } else {
              imageNodeRef.current?.getLayer()?.batchDraw();
            }

            const totalFrames = decoder.tracks.selectedTrack?.frameCount || 1;
            frameIndex = (frameIndex + 1) % totalFrames;

            frameTimer = setTimeout(() => {
              if (!cancelled) {
                rafId = requestAnimationFrame(renderNextFrame);
              }
            }, delayMs);
          } catch {
            if (!cancelled && decoder) {
              try {
                decoder.close();
              } catch {
                decoder = null;
              }
              decoder = null;
            }
          }
        };

        renderNextFrame();
      } catch {
        if (decoder) {
          try {
            decoder.close();
          } catch {
            decoder = null;
          }
          decoder = null;
        }
      }
    }

    startGifPlayback();

    return () => {
      cancelled = true;
      abortController.abort();
      if (frameTimer) {
        clearTimeout(frameTimer);
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
      }
      if (decoder) {
        try {
          decoder.close();
        } catch {
          decoder = null;
        }
      }
      animCanvas = null;
    };
  }, [imageNodeRef, src]);

  return state;
}

function getHostname(rawUrl) {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return "Link";
  }
}

function drawRoundedRectPath(ctx, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(w - r, 0);
  ctx.quadraticCurveTo(w, 0, w, r);
  ctx.lineTo(w, h - r);
  ctx.quadraticCurveTo(w, h, w - r, h);
  ctx.lineTo(r, h);
  ctx.quadraticCurveTo(0, h, 0, h - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
}

function drawHeartPath(ctx, w, h) {
  ctx.beginPath();
  ctx.moveTo(0.5 * w, 0.92 * h);
  ctx.bezierCurveTo(0.08 * w, 0.68 * h, 0.02 * w, 0.36 * h, 0.16 * w, 0.2 * h);
  ctx.bezierCurveTo(0.28 * w, 0.06 * h, 0.45 * w, 0.12 * h, 0.5 * w, 0.27 * h);
  ctx.bezierCurveTo(0.55 * w, 0.12 * h, 0.72 * w, 0.06 * h, 0.84 * w, 0.2 * h);
  ctx.bezierCurveTo(0.98 * w, 0.36 * h, 0.92 * w, 0.68 * h, 0.5 * w, 0.92 * h);
  ctx.closePath();
}

function drawStarPath(ctx, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const outerRx = w * 0.48;
  const outerRy = h * 0.48;
  const innerRx = w * 0.21;
  const innerRy = h * 0.21;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rx = i % 2 === 0 ? outerRx : innerRx;
    const ry = i % 2 === 0 ? outerRy : innerRy;
    const px = cx + Math.cos(angle) * rx;
    const py = cy + Math.sin(angle) * ry;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
}

function traceFramePath(ctx, frame, w, h) {
  if (frame === "circle") {
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.closePath();
    return;
  }
  if (frame === "rounded") {
    drawRoundedRectPath(ctx, w, h, Math.min(28, Math.min(w, h) * 0.2));
    return;
  }
  if (frame === "heart") {
    drawHeartPath(ctx, w, h);
    return;
  }
  if (frame === "star") {
    drawStarPath(ctx, w, h);
    return;
  }
  drawRoundedRectPath(ctx, w, h, 8);
}

function ReadOnlyCanvasItem({ item }) {
  const imageNodeRef = useRef(null);
  const { image, failed } = useReadOnlyKonvaImage(
    item.type === "image" ? item.src : "",
    imageNodeRef,
  );
  const width = Math.max(60, item.width || 220);
  const height = Math.max(50, item.height || 160);
  const isSticker = isStickerItem(item);
  const frame = isSticker ? "none" : item.frame || "none";
  const hasShapeFrame = item.type === "image" && !isSticker && frame !== "none";
  const imageBoxX = hasShapeFrame || isSticker ? 0 : 8;
  const imageBoxY = hasShapeFrame || isSticker ? 0 : 8;
  const imageBoxW = hasShapeFrame || isSticker ? width : Math.max(20, width - 16);
  const imageBoxH =
    hasShapeFrame || isSticker ? height : Math.max(20, height - (item.text ? 36 : 16));

  const natural = getNaturalSize(image);
  const cropRect =
    image && item.crop && natural.width > 0 && natural.height > 0
      ? {
          x: Math.round((item.crop.x || 0) * natural.width),
          y: Math.round((item.crop.y || 0) * natural.height),
          width: Math.max(1, Math.round((item.crop.width || 1) * natural.width)),
          height: Math.max(1, Math.round((item.crop.height || 1) * natural.height)),
        }
      : undefined;

  return (
    <Group
      x={item.x || 0}
      y={item.y || 0}
      rotation={item.rotation || 0}
      listening={false}
    >
      {item.type === "image" && (
        <>
          {!hasShapeFrame && !isSticker && (
            <Rect
              width={width}
              height={height}
              fill={WHITE}
              cornerRadius={12}
              stroke="rgba(23, 20, 18, 0.14)"
              strokeWidth={1}
              shadowColor="rgba(0, 0, 0, 0.14)"
              shadowBlur={14}
              shadowOffsetY={6}
            />
          )}

          {image ? (
            <Group
              x={imageBoxX}
              y={imageBoxY}
              clipFunc={
                hasShapeFrame
                  ? (ctx) => traceFramePath(ctx, frame, imageBoxW, imageBoxH)
                  : undefined
              }
            >
              <KonvaImage
                ref={imageNodeRef}
                image={image}
                x={0}
                y={0}
                width={imageBoxW}
                height={imageBoxH}
                crop={cropRect}
                scaleX={item.flipX ? -1 : 1}
                scaleY={item.flipY ? -1 : 1}
                offsetX={item.flipX ? imageBoxW : 0}
                offsetY={item.flipY ? imageBoxH : 0}
                cornerRadius={hasShapeFrame || isSticker ? 0 : 8}
              />
            </Group>
          ) : (
            <Text
              x={16}
              y={height / 2 - 10}
              width={width - 32}
              align="center"
              text={failed ? "Image unavailable" : "Loading image..."}
              fontFamily="Inter, sans-serif"
              fontSize={13}
              fill={INK}
            />
          )}

          {hasShapeFrame && (
            <Shape
              sceneFunc={(ctx, shape) => {
                traceFramePath(ctx, frame, imageBoxW, imageBoxH);
                ctx.fillStrokeShape(shape);
              }}
              stroke="rgba(23, 20, 18, 0.22)"
              strokeWidth={1.5}
            />
          )}

          {!hasShapeFrame && !isSticker && item.text && (
            <Text
              x={10}
              y={height - 24}
              width={width - 20}
              text={item.text}
              fontFamily="Inter, sans-serif"
              fontSize={12}
              fill={INK}
              ellipsis
              wrap="none"
            />
          )}
        </>
      )}

      {item.type === "swatch" && (
        <>
          <Rect
            width={width}
            height={height}
            fill={WHITE}
            cornerRadius={12}
            stroke="rgba(23, 20, 18, 0.14)"
            strokeWidth={1}
            shadowColor="rgba(0, 0, 0, 0.14)"
            shadowBlur={14}
            shadowOffsetY={6}
          />
          <Rect
            x={8}
            y={8}
            width={Math.max(20, width - 16)}
            height={Math.max(24, height - 56)}
            fill={item.src || ACCENT}
            cornerRadius={8}
            stroke="rgba(23, 20, 18, 0.12)"
            strokeWidth={1}
          />
          <Text
            x={12}
            y={height - 42}
            width={width - 24}
            text={(item.src || ACCENT).toUpperCase()}
            fontFamily="Inter, sans-serif"
            fontStyle="bold"
            fontSize={12}
            fill={INK}
            ellipsis
            wrap="none"
          />
          <Text
            x={12}
            y={height - 24}
            width={width - 24}
            text={item.text || "Colour swatch"}
            fontFamily="Inter, sans-serif"
            fontSize={12}
            fill="rgba(23, 20, 18, 0.72)"
            ellipsis
            wrap="none"
          />
        </>
      )}

      {item.type === "note" && (
        <>
          <Rect
            width={width}
            height={height}
            fill={item.src || "#ffe29a"}
            cornerRadius={12}
            stroke="rgba(23, 20, 18, 0.16)"
            strokeWidth={1}
            shadowColor="rgba(0, 0, 0, 0.14)"
            shadowBlur={14}
            shadowOffsetY={6}
          />
          <Text
            x={14}
            y={12}
            text="NOTE"
            fontFamily="Inter, sans-serif"
            fontStyle="bold"
            fontSize={10}
            letterSpacing={1}
            fill="rgba(23, 20, 18, 0.6)"
          />
          <Text
            x={14}
            y={30}
            width={width - 28}
            height={Math.max(20, height - 44)}
            text={item.text || ""}
            fontFamily="Inter, sans-serif"
            fontSize={item.fontSize || 14}
            lineHeight={1.4}
            fill={INK}
            ellipsis
          />
        </>
      )}

      {item.type === "link" && (
        <>
          <Rect
            width={width}
            height={height}
            fill={WHITE}
            cornerRadius={12}
            stroke="rgba(23, 20, 18, 0.16)"
            strokeWidth={1}
            shadowColor="rgba(0, 0, 0, 0.14)"
            shadowBlur={14}
            shadowOffsetY={6}
          />
          <Rect x={12} y={12} width={44} height={20} fill={ACCENT} cornerRadius={10} />
          <Text
            x={12}
            y={17}
            width={44}
            align="center"
            text="LINK"
            fontFamily="Inter, sans-serif"
            fontStyle="bold"
            fontSize={10}
            fill={INK}
          />
          <Text
            x={64}
            y={16}
            width={Math.max(20, width - 76)}
            text={getHostname(item.src)}
            fontFamily="Inter, sans-serif"
            fontSize={12}
            fill="rgba(23, 20, 18, 0.65)"
            ellipsis
            wrap="none"
          />
          <Text
            x={12}
            y={42}
            width={width - 24}
            height={Math.max(20, height - 72)}
            text={item.text || item.src || "Saved link"}
            fontFamily="Playfair Display, Georgia, serif"
            fontStyle="bold"
            fontSize={15}
            lineHeight={1.3}
            fill={INK}
            ellipsis
          />
          <Text
            x={12}
            y={height - 24}
            width={width - 24}
            text={item.src}
            fontFamily="Inter, sans-serif"
            fontSize={11}
            fill="rgba(23, 20, 18, 0.6)"
            ellipsis
            wrap="none"
          />
        </>
      )}

      {item.type === "text" && (
        <Text
          x={14}
          y={14}
          width={width - 28}
          height={Math.max(20, height - 28)}
          text={item.text || ""}
          fontFamily="Playfair Display, Georgia, serif"
          fontSize={item.fontSize || 20}
          lineHeight={1.3}
          fill={INK}
          ellipsis
        />
      )}

      {item.type === "emoji" && (
        <Text
          x={0}
          y={0}
          width={width}
          height={height}
          align="center"
          verticalAlign="middle"
          text={item.text || "✨"}
          fontFamily="Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif"
          fontSize={item.fontSize || 56}
        />
      )}
    </Group>
  );
}

function computeContentBounds(items) {
  if (!items || items.length === 0) {
    return null;
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const item of items) {
    const x = item.x || 0;
    const y = item.y || 0;
    const w = Math.max(60, item.width || 220);
    const h = Math.max(50, item.height || 160);
    const rad = ((item.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const corners = [
      { x, y },
      { x: x + w * cos, y: y + w * sin },
      { x: x - h * sin, y: y + h * cos },
      { x: x + w * cos - h * sin, y: y + w * sin + h * cos },
    ];
    for (const pt of corners) {
      minX = Math.min(minX, pt.x);
      minY = Math.min(minY, pt.y);
      maxX = Math.max(maxX, pt.x);
      maxY = Math.max(maxY, pt.y);
    }
  }

  return {
    minX,
    minY,
    width: Math.max(120, maxX - minX),
    height: Math.max(120, maxY - minY),
  };
}

export default function ReadOnlyBoardCanvas({
  boardId,
  items = [],
  backgroundColor = DEFAULT_BG,
}) {
  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const hasUserAdjustedRef = useRef(false);

  const [stageSize, setStageSize] = useState({ width: 820, height: 460 });
  const [zoom, setZoom] = useState(1);
  const [stagePos, setStagePos] = useState({ x: 0, y: 0 });

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => (a.z || 0) - (b.z || 0)),
    [items],
  );

  const fitBoardToViewport = useCallback(
    (size) => {
      const bounds = computeContentBounds(items);
      if (!bounds) {
        setZoom(1);
        setStagePos({ x: 0, y: 0 });
        return;
      }
      const pad = 48;
      const availW = Math.max(200, size.width - pad * 2);
      const availH = Math.max(200, size.height - pad * 2);
      const rawScale = Math.min(availW / bounds.width, availH / bounds.height, 1);
      const nextZoom = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, Number(rawScale.toFixed(2))),
      );
      const offsetX = (size.width - bounds.width * nextZoom) / 2 - bounds.minX * nextZoom;
      const offsetY =
        (size.height - bounds.height * nextZoom) / 2 - bounds.minY * nextZoom;

      setZoom(nextZoom);
      setStagePos({
        x: Math.round(offsetX),
        y: Math.round(offsetY),
      });
    },
    [items],
  );

  useEffect(() => {
    hasUserAdjustedRef.current = false;
  }, [boardId]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return undefined;
    }

    const updateSize = () => {
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nextSize = {
          width: Math.floor(rect.width),
          height: Math.floor(rect.height),
        };
        setStageSize(nextSize);
        if (!hasUserAdjustedRef.current) {
          fitBoardToViewport(nextSize);
        }
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(element);
    return () => observer.disconnect();
  }, [fitBoardToViewport]);

  function handleWheel(event) {
    event.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    const pointer = stage.getPointerPosition();
    if (!pointer) {
      return;
    }
    hasUserAdjustedRef.current = true;
    const oldScale = zoom;
    const direction = event.evt.deltaY > 0 ? -1 : 1;
    const rawScale = direction > 0 ? oldScale * 1.08 : oldScale / 1.08;
    const nextScale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(rawScale.toFixed(2))));
    const pointTo = {
      x: (pointer.x - stagePos.x) / oldScale,
      y: (pointer.y - stagePos.y) / oldScale,
    };
    setZoom(nextScale);
    setStagePos({
      x: Math.round(pointer.x - pointTo.x * nextScale),
      y: Math.round(pointer.y - pointTo.y * nextScale),
    });
  }

  function applyZoomButton(nextZoom) {
    hasUserAdjustedRef.current = true;
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(nextZoom.toFixed(2))));
    const center = {
      x: stageSize.width / 2,
      y: stageSize.height / 2,
    };
    const pointTo = {
      x: (center.x - stagePos.x) / zoom,
      y: (center.y - stagePos.y) / zoom,
    };
    setZoom(clamped);
    setStagePos({
      x: Math.round(center.x - pointTo.x * clamped),
      y: Math.round(center.y - pointTo.y * clamped),
    });
  }

  return (
    <div className="mb-3">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
        <span className="small text-body-secondary">
          Read-only canvas preview · Drag to pan, scroll or use controls to zoom
        </span>
        <div
          className="btn-group btn-group-sm"
          role="group"
          aria-label="Preview canvas zoom"
        >
          <button
            type="button"
            className="btn btn-outline-dark"
            aria-label="Zoom out preview"
            onClick={() => applyZoomButton(zoom - ZOOM_STEP)}
          >
            -
          </button>
          <button
            type="button"
            className="btn btn-outline-dark"
            title="Fit board to view"
            onClick={() => {
              hasUserAdjustedRef.current = false;
              fitBoardToViewport(stageSize);
            }}
          >
            {Math.round(zoom * 100)}% · Fit
          </button>
          <button
            type="button"
            className="btn btn-outline-dark"
            aria-label="Zoom in preview"
            onClick={() => applyZoomButton(zoom + ZOOM_STEP)}
          >
            +
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="explore-preview-canvas position-relative overflow-hidden border rounded-3"
        style={{
          background: backgroundColor,
          cursor: "grab",
        }}
        aria-label="Read-only moodboard canvas preview"
      >
        <Stage
          ref={stageRef}
          width={stageSize.width}
          height={stageSize.height}
          scaleX={zoom}
          scaleY={zoom}
          x={stagePos.x}
          y={stagePos.y}
          draggable
          onWheel={handleWheel}
          onDragStart={() => {
            hasUserAdjustedRef.current = true;
          }}
          onDragEnd={(event) => {
            if (event.target === stageRef.current) {
              setStagePos({
                x: Math.round(event.target.x()),
                y: Math.round(event.target.y()),
              });
            }
          }}
        >
          <Layer listening={false}>
            <Rect
              x={-6000}
              y={-6000}
              width={12000}
              height={12000}
              fill={backgroundColor}
            />
            {sortedItems.map((item) => (
              <ReadOnlyCanvasItem key={item.id} item={item} />
            ))}
          </Layer>
        </Stage>

        {sortedItems.length === 0 && (
          <div
            className="position-absolute top-50 start-50 translate-middle text-center p-3 surface-card"
            style={{ pointerEvents: "none", maxWidth: "320px" }}
          >
            <p className="mb-0 small text-body-secondary">This board has no items yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}
