import { useEffect, useState } from "react";
import { Group, Image as KonvaImage, Rect, Text } from "react-konva";
import {
  DEFAULT_NOTE_FONT_SIZE,
  DEFAULT_TEXT_FONT_SIZE,
  THEME_COLORS,
} from "./constants";

function useKonvaImage(src) {
  const [state, setState] = useState({ image: null, failed: false });

  useEffect(() => {
    if (!src) {
      setState({ image: null, failed: false });
      return undefined;
    }

    let cancelled = false;
    const img = new window.Image();
    if (src.startsWith("http://") || src.startsWith("https://")) {
      img.crossOrigin = "anonymous";
    }

    img.onload = () => {
      if (!cancelled) {
        setState({ image: img, failed: false });
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setState({ image: null, failed: true });
      }
    };
    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [src]);

  return state;
}

function getHostname(rawUrl) {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return "Link";
  }
}

export default function CanvasItem({
  item,
  isSelected,
  isExporting = false,
  canEdit,
  onSelect,
  onChange,
  registerNode,
}) {
  const { image, failed } = useKonvaImage(item.type === "image" ? item.src : "");
  const width = Math.max(60, item.width || 220);
  const height = Math.max(50, item.height || 160);
  const showSelected = isSelected && !isExporting;
  const noteFontSize = item.fontSize || DEFAULT_NOTE_FONT_SIZE;
  const textFontSize = item.fontSize || DEFAULT_TEXT_FONT_SIZE;

  function handleDragEnd(event) {
    onChange(item.id, {
      x: Math.round(event.target.x()),
      y: Math.round(event.target.y()),
    });
  }

  function handleTransformEnd(event) {
    const node = event.target;
    const scaleX = node.scaleX();
    const scaleY = node.scaleY();
    node.scaleX(1);
    node.scaleY(1);

    onChange(item.id, {
      x: Math.round(node.x()),
      y: Math.round(node.y()),
      width: Math.max(60, Math.round(width * scaleX)),
      height: Math.max(50, Math.round(height * scaleY)),
      rotation: Math.round(node.rotation() * 10) / 10,
    });
  }

  return (
    <Group
      ref={(node) => registerNode(item.id, node)}
      id={item.id}
      x={item.x}
      y={item.y}
      rotation={item.rotation || 0}
      draggable={canEdit}
      onClick={(e) => {
        e.cancelBubble = true;
        onSelect(item.id);
      }}
      onTap={(e) => {
        e.cancelBubble = true;
        onSelect(item.id);
      }}
      onDragStart={(e) => {
        e.cancelBubble = true;
        onSelect(item.id);
      }}
      onDragEnd={handleDragEnd}
      onTransformEnd={handleTransformEnd}
    >
      {item.type === "image" && (
        <>
          <Rect
            width={width}
            height={height}
            fill={THEME_COLORS.white}
            cornerRadius={12}
            stroke={showSelected ? THEME_COLORS.accent : "rgba(23, 20, 18, 0.14)"}
            strokeWidth={showSelected ? 2 : 1}
            shadowColor="rgba(0, 0, 0, 0.14)"
            shadowBlur={14}
            shadowOffsetY={6}
          />
          {image ? (
            <KonvaImage
              image={image}
              x={8}
              y={8}
              width={Math.max(20, width - 16)}
              height={Math.max(20, height - (item.text ? 36 : 16))}
              cornerRadius={8}
            />
          ) : (
            <Text
              x={16}
              y={height / 2 - 10}
              width={width - 32}
              align="center"
              text={failed ? "Image unavailable" : "Loading image..."}
              fontFamily="Inter, sans-serif"
              fontSize={13}
              fill={THEME_COLORS.ink}
            />
          )}
          {item.text && (
            <Text
              x={10}
              y={height - 24}
              width={width - 20}
              text={item.text}
              fontFamily="Inter, sans-serif"
              fontSize={12}
              fill={THEME_COLORS.ink}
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
            fill={THEME_COLORS.white}
            cornerRadius={12}
            stroke={showSelected ? THEME_COLORS.accent : "rgba(23, 20, 18, 0.14)"}
            strokeWidth={showSelected ? 2 : 1}
            shadowColor="rgba(0, 0, 0, 0.14)"
            shadowBlur={14}
            shadowOffsetY={6}
          />
          <Rect
            x={8}
            y={8}
            width={Math.max(20, width - 16)}
            height={Math.max(24, height - 56)}
            fill={item.src || THEME_COLORS.accent}
            cornerRadius={8}
            stroke="rgba(23, 20, 18, 0.12)"
            strokeWidth={1}
          />
          <Text
            x={12}
            y={height - 42}
            width={width - 24}
            text={(item.src || THEME_COLORS.accent).toUpperCase()}
            fontFamily="Inter, sans-serif"
            fontStyle="bold"
            fontSize={12}
            fill={THEME_COLORS.ink}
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
            stroke={showSelected ? THEME_COLORS.accent : "rgba(23, 20, 18, 0.16)"}
            strokeWidth={showSelected ? 2 : 1}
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
            text={item.text || "Double-click or edit in settings"}
            fontFamily="Inter, sans-serif"
            fontSize={noteFontSize}
            lineHeight={1.4}
            fill={THEME_COLORS.ink}
            ellipsis
          />
        </>
      )}

      {item.type === "link" && (
        <>
          <Rect
            width={width}
            height={height}
            fill={THEME_COLORS.white}
            cornerRadius={12}
            stroke={showSelected ? THEME_COLORS.accent : "rgba(23, 20, 18, 0.16)"}
            strokeWidth={showSelected ? 2 : 1}
            shadowColor="rgba(0, 0, 0, 0.14)"
            shadowBlur={14}
            shadowOffsetY={6}
          />
          <Rect
            x={12}
            y={12}
            width={44}
            height={20}
            fill={THEME_COLORS.accent}
            cornerRadius={10}
          />
          <Text
            x={12}
            y={17}
            width={44}
            align="center"
            text="LINK"
            fontFamily="Inter, sans-serif"
            fontStyle="bold"
            fontSize={10}
            fill={THEME_COLORS.ink}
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
            fill={THEME_COLORS.ink}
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
        <>
          {!isExporting && (
            <Rect
              width={width}
              height={height}
              fill="rgba(255, 255, 255, 0.55)"
              cornerRadius={12}
              stroke={showSelected ? THEME_COLORS.accent : "rgba(23, 20, 18, 0.14)"}
              strokeWidth={showSelected ? 2 : 1}
              dash={showSelected ? undefined : [4, 4]}
            />
          )}
          <Text
            x={14}
            y={14}
            width={width - 28}
            height={Math.max(20, height - 28)}
            text={item.text || "Type heading or caption"}
            fontFamily="Playfair Display, Georgia, serif"
            fontSize={textFontSize}
            lineHeight={1.3}
            fill={THEME_COLORS.ink}
            ellipsis
          />
        </>
      )}
    </Group>
  );
}
