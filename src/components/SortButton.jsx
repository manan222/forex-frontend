import React from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

// Column title that switches between ascending and descending.
export function SortButton({ label, descending, onChange }) {
  const next = descending ? "ascending" : "descending";
  return (
    <button
      type="button"
      className="sort"
      data-tooltip={"Sort " + next}
      aria-label={"Sort by " + label.toLowerCase() + " " + next}
      onClick={() => onChange(!descending)}
    >
      {label} {descending ? <ArrowDown /> : <ArrowUp />}
    </button>
  );
}
