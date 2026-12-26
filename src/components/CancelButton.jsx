import React, { useState } from "react";

// Cancelling a transaction cannot be undone, so it takes a second click.
export function CancelButton({ busy, onCancel }) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button
        type="button"
        className="red"
        disabled={busy}
        onClick={() => setAsking(true)}
      >
        Cancel transaction
      </button>
    );
  return (
    <span className="confirm-cancel" role="group" aria-label="Confirm">
      Cancel this transaction?
      <button
        type="button"
        className="red"
        autoFocus
        disabled={busy}
        onClick={onCancel}
      >
        Yes, cancel it
      </button>
      <button type="button" disabled={busy} onClick={() => setAsking(false)}>
        Keep it
      </button>
    </span>
  );
}
