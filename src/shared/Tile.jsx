export default function Tile({ color = "#fff", children }) {
  return (
    <div className="tile h-100" style={{ background: color }}>
      {children}
    </div>
  );
}
