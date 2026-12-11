import { useRef, useState } from "react";
import Tile from "./Tile";

export default function DragTile({ color, children }) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const start = useRef(null);

  const down = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
  };
  const move = (e) => {
    if (start.current) {
      setPos({ x: e.clientX - start.current.x, y: e.clientY - start.current.y });
    }
  };
  const up = () => {
    start.current = null;
  };

  return (
    <div
      className="drag col"
      style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <Tile color={color}>{children}</Tile>
    </div>
  );
}
