import React from "react";
import { Check, X } from "lucide-react";

// Save and cancel for a table row that is being edited in place. Without
// onSave the first button submits its form.
export function SaveCancelButtons({
  saveLabel,
  cancelLabel,
  busy,
  onSave,
  onCancel,
}) {
  return (
    <span className="flex save-cancel">
      <button
        type={onSave ? "button" : "submit"}
        className="icon-button save"
        aria-label={saveLabel}
        disabled={busy}
        onClick={onSave}
      >
        <Check />
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={cancelLabel}
        disabled={busy}
        onClick={onCancel}
      >
        <X />
      </button>
    </span>
  );
}

// Enter saves the row. Escape cancels it without closing a dialog around it.
export const rowKeys = (onSave, onCancel) => (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    onSave();
  }
  if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    onCancel();
  }
};
