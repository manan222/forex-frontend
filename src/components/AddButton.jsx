import React from "react";
import { Plus } from "lucide-react";

// Main "add" action in a page heading.
export function AddButton({ children, onClick }) {
  return (
    <button className="primary" onClick={onClick}>
      <Plus />
      {children}
    </button>
  );
}
