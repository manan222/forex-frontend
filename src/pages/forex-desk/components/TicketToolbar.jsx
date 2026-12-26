import React from "react";
import { Printer } from "lucide-react";
import { CancelButton } from "../../../components/CancelButton.jsx";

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
      {onCancel && <CancelButton busy={busy} onCancel={onCancel} />}
    </div>
  );
}
