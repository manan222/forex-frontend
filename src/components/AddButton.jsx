import React from "react";
import { Plus } from "lucide-react";

// Main "add" action in a page heading. A page with a second way to add sets
// `outline` on it, so Solar stays on the one primary action.
export function AddButton({ children, onClick, outline = false }) {
  return (
    <button
      type="button"
      className={outline ? "outline" : "primary"}
      onClick={onClick}
    >
      <Plus />
      {children}
    </button>
  );
}
