import React from "react";
import { Printer } from "lucide-react";

// Actions of a saved ticket. A handler that is not given hides its button.
export function TicketToolbar({ busy, onView, onCancel }) {
  if (!onView && !onCancel) return null;
  return (
    <div className="desk-toolbar">
      {onView && (
        <button type="button" disabled={busy} onClick={onView}>
          <Printer />
          View record
        </button>
      )}
      {onCancel && (
        <button
          type="button"
          className="red"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel transaction
        </button>
      )}
    </div>
  );
}
