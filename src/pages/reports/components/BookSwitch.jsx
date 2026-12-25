import React from "react";
import { books } from "../reportTypes.js";

// Switch between the workspace and the two example books.
export function BookSwitch({ book, lines, onChange }) {
  const references = new Set(lines.map((line) => line.id)).size;
  return (
    <div className="report-mode">
      <div className="seg">
        {books.map(({ name }, i) => (
          <button
            key={name}
            aria-pressed={book === i}
            className={book === i ? "on" : ""}
            onClick={() => onChange(i)}
          >
            {name}
          </button>
        ))}
      </div>
      <small>
        {references} references · {lines.length} journal lines
      </small>
    </div>
  );
}
