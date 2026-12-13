import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { Circle, Group, Layer, Rect, Stage, Text, Transformer } from "react-konva";
import CanvasItem from "./CanvasItem";
import { MAX_ZOOM, MIN_ZOOM, THEME_COLORS } from "./constants";

const BoardCanvas = forwardRef(function BoardCanvas(
  {
    items,
    selectedId,
    canEdit,
    zoom,
    cursors = [],
    onZoomChange,
    onSelect,
    onChangeItem,
    onDeleteSelected,
    onUndo,
    onRedo,
    onDropImageFile,
    onCursorMove,
  },
  ref,
) {
  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const transformerRef = useRef(null);
  const cursorLayerRef = useRef(null);
  const nodeMapRef = useRef(new Map());

  const [stageSize, setStageSize] = useState({ width: 820, height: 560 });
  const [stagePos, setStagePos] = useState({ x: 0, y: 0 });
  const [dragOver, setDragOver] = useState(false);

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => (a.z || 0) - (b.z || 0)),
    [items],
  );

  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return undefined;
    }

    const updateSize = () => {
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({
          width: Math.floor(rect.width),
          height: Math.floor(rect.height),
        });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) {
      return;
    }

    if (canEdit && selectedId) {
      const selectedNode = nodeMapRef.current.get(selectedId);
      if (selectedNode) {
        transformer.nodes([selectedNode]);
        transformer.getLayer()?.batchDraw();
        return;
      }
    }

    transformer.nodes([]);
    transformer.getLayer()?.batchDraw();
  }, [canEdit, selectedId, sortedItems]);

  useEffect(() => {
    function handleKeyDown(event) {
      const tag = event.target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        event.target?.isContentEditable
      ) {
        return;
      }

      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          onRedo();
        } else {
          onUndo();
        }
        return;
      }

      if (mod && event.key.toLowerCase() === "y") {
        event.preventDefault();
        onRedo();
        return;
      }

      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        selectedId &&
        canEdit
      ) {
        event.preventDefault();
        onDeleteSelected();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canEdit, onDeleteSelected, onRedo, onUndo, selectedId]);

  useImperativeHandle(
    ref,
    () => ({
      resetView() {
        onZoomChange(1);
        setStagePos({ x: 0, y: 0 });
      },
      exportPng(filename) {
        const stage = stageRef.current;
        if (!stage) {
          return { ok: false, error: "Canvas is not ready yet." };
        }

        const transformer = transformerRef.current;
        const cursorLayer = cursorLayerRef.current;
        const previousNodes = transformer ? transformer.nodes() : [];
        const previousScale = { x: stage.scaleX(), y: stage.scaleY() };
        const previousPos = stage.position();

        try {
          if (transformer) {
            transformer.nodes([]);
          }
          if (cursorLayer) {
            cursorLayer.visible(false);
          }
          stage.scale({ x: 1, y: 1 });
          stage.position({ x: 0, y: 0 });
          stage.batchDraw();

          let exportBounds = {
            x: 0,
            y: 0,
            width: stageSize.width,
            height: stageSize.height,
          };

          if (items.length > 0) {
            let minX = Infinity;
            let minY = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;

            for (const item of items) {
              const node = nodeMapRef.current.get(item.id);
              if (node) {
                const box = node.getClientRect({ relativeTo: stage });
                minX = Math.min(minX, box.x);
                minY = Math.min(minY, box.y);
                maxX = Math.max(maxX, box.x + box.width);
                maxY = Math.max(maxY, box.y + box.height);
              } else {
                const w = item.width || 220;
                const h = item.height || 160;
                minX = Math.min(minX, item.x);
                minY = Math.min(minY, item.y);
                maxX = Math.max(maxX, item.x + w);
                maxY = Math.max(maxY, item.y + h);
              }
            }

            exportBounds = {
              x: minX - 48,
              y: minY - 48,
              width: Math.max(320, maxX - minX + 96),
              height: Math.max(240, maxY - minY + 96),
            };
          }

          const dataUrl = stage.toDataURL({
            ...exportBounds,
            pixelRatio: 2,
          });

          const link = document.createElement("a");
          link.download = filename;
          link.href = dataUrl;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);

          return { ok: true };
        } catch {
          return {
            ok: false,
            error:
              "PNG export was blocked by an external image without cross-origin permissions.",
          };
        } finally {
          if (cursorLayer) {
            cursorLayer.visible(true);
          }
          stage.scale(previousScale);
          stage.position(previousPos);
          if (transformer && previousNodes.length > 0) {
            transformer.nodes(previousNodes);
          }
          stage.batchDraw();
        }
      },
    }),
    [items, onZoomChange, stageSize.height, stageSize.width],
  );

  function registerNode(id, node) {
    if (node) {
      nodeMapRef.current.set(id, node);
    } else {
      nodeMapRef.current.delete(id);
    }
  }

  function handleWheel(event) {
    event.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) {
      return;
    }

    const oldScale = zoom;
    const pointer = stage.getPointerPosition();
    if (!pointer) {
      return;
    }

    const scaleBy = 1.08;
    const direction = event.evt.deltaY > 0 ? -1 : 1;
    const rawScale = direction > 0 ? oldScale * scaleBy : oldScale / scaleBy;
    const nextScale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(rawScale.toFixed(2))));

    const mousePointTo = {
      x: (pointer.x - stagePos.x) / oldScale,
      y: (pointer.y - stagePos.y) / oldScale,
    };

    onZoomChange(nextScale);
    setStagePos({
      x: pointer.x - mousePointTo.x * nextScale,
      y: pointer.y - mousePointTo.y * nextScale,
    });
  }

  function handleStageMouseDown(event) {
    const clickedOnBackground =
      event.target === event.target.getStage() ||
      event.target?.attrs?.name === "canvas-backdrop";
    if (clickedOnBackground) {
      onSelect(null);
    }
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragOver(false);
    if (!canEdit) {
      return;
    }
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      onDropImageFile(file);
    }
  }

  return (
    <div
      ref={containerRef}
      className="surface-card position-relative overflow-hidden"
      style={{
        height: "68vh",
        minHeight: "440px",
        background: THEME_COLORS.paper,
        borderColor: dragOver ? THEME_COLORS.accent : undefined,
        borderWidth: dragOver ? "2px" : undefined,
      }}
      onDragOver={(event) => {
        if (canEdit) {
          event.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      aria-label="Moodboard canvas"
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
        onMouseDown={handleStageMouseDown}
        onMouseMove={() => {
          if (!onCursorMove || !stageRef.current) {
            return;
          }
          const pointer = stageRef.current.getPointerPosition();
          if (pointer) {
            onCursorMove(
              (pointer.x - stagePos.x) / zoom,
              (pointer.y - stagePos.y) / zoom,
            );
          }
        }}
        onTouchStart={handleStageMouseDown}
        onDragEnd={(event) => {
          if (event.target === stageRef.current) {
            setStagePos({
              x: Math.round(event.target.x()),
              y: Math.round(event.target.y()),
            });
          }
        }}
      >
        <Layer>
          <Rect
            name="canvas-backdrop"
            x={-6000}
            y={-6000}
            width={12000}
            height={12000}
            fill={THEME_COLORS.paper}
          />
          {sortedItems.map((item) => (
            <CanvasItem
              key={item.id}
              item={item}
              isSelected={item.id === selectedId}
              canEdit={canEdit}
              onSelect={onSelect}
              onChange={onChangeItem}
              registerNode={registerNode}
            />
          ))}
          {canEdit && (
            <Transformer
              ref={transformerRef}
              rotateEnabled
              borderStroke={THEME_COLORS.accent}
              borderStrokeWidth={2}
              anchorStroke={THEME_COLORS.ink}
              anchorFill={THEME_COLORS.white}
              anchorSize={9}
              boundBoxFunc={(oldBox, newBox) => {
                if (newBox.width < 60 || newBox.height < 50) {
                  return oldBox;
                }
                return newBox;
              }}
            />
          )}
        </Layer>
        <Layer ref={cursorLayerRef} listening={false}>
          {cursors.map((cursor) => (
            <Group key={cursor.socketId} x={cursor.x} y={cursor.y}>
              <Circle
                radius={5}
                fill={cursor.color || THEME_COLORS.accent}
                stroke={THEME_COLORS.white}
                strokeWidth={2}
              />
              <Rect
                x={8}
                y={6}
                width={Math.max(48, (cursor.name || "User").length * 7 + 14)}
                height={20}
                fill={cursor.color || THEME_COLORS.ink}
                cornerRadius={6}
              />
              <Text
                x={14}
                y={10}
                text={cursor.name || "User"}
                fontFamily="Inter, sans-serif"
                fontSize={11}
                fill={THEME_COLORS.white}
              />
            </Group>
          ))}
        </Layer>
      </Stage>

      {items.length === 0 && (
        <div
          className="position-absolute top-50 start-50 translate-middle text-center px-3"
          style={{ pointerEvents: "none", maxWidth: "360px" }}
        >
          <p className="fw-semibold mb-1">Your canvas is empty</p>
          <p className="small text-body-secondary mb-0">
            {canEdit
              ? "Add notes, swatches, text, links, or drop an image file here."
              : "This board does not have any items yet."}
          </p>
        </div>
      )}
    </div>
  );
});

export default BoardCanvas;
