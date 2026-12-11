import Tile from "../shared/Tile";
import DragTile from "../shared/DragTile";

const samples = [
  ["Linen texture", "#d8c8b0"],
  ["Terracotta", "#e09a7c"],
  ["Slow mornings", "#ffffff"],
  ["Rattan chair", "#e9d3a8"],
];
const doors = [
  ["UI/UX", "#c9d6ff"],
  ["Fashion", "#ffcadb"],
  ["Styling", "#e3d1ff"],
  ["Interior", "#d5e3c4"],
  ["Vision board", "#ffe29a"],
];
const steps = ["Collect images and links", "Arrange them together", "Share or export"];

export default function Landing() {
  return (
    <>
      <section className="text-center py-5">
        <h1 className="display-4">Pin it. Shape it. Build it together.</h1>
        <p>Drag the pieces around.</p>
        <div className="row row-cols-2 row-cols-md-4 g-3 mt-3">
          {samples.map(([name, color]) => (
            <DragTile key={name} color={color}>
              {name}
            </DragTile>
          ))}
        </div>
      </section>
      <section className="py-5">
        <h2>Five doors</h2>
        <div className="row row-cols-2 row-cols-md-5 g-3">
          {doors.map(([name, color]) => (
            <div className="col" key={name}>
              <Tile color={color}>{name}</Tile>
            </div>
          ))}
        </div>
      </section>
      <section className="py-5">
        <h2>How it works</h2>
        <div className="row row-cols-1 row-cols-md-3 g-3">
          {steps.map((step) => (
            <div className="col" key={step}>
              <Tile>{step}</Tile>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
