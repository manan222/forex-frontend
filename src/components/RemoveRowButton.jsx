import React from "react";
import { X } from "lucide-react";

export function RemoveRowButton({ name, onClick }) {
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={"Remove " + name}
      onClick={onClick}
    >
      <X />
    </button>
  );
}
