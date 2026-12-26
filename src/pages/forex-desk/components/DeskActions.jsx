import React from "react";

// Submit buttons. Their `value` is the status the ticket is saved with.
export function DeskActions({ saved, side, canPost, disabled }) {
  return (
    <div className="desk-actions">
      {canPost && (
        <button className="post" value="Posted" disabled={disabled}>
          Post — {side.toUpperCase()}
        </button>
      )}
      <button className="outline" value="Draft" disabled={disabled}>
        {saved ? "Update draft" : "Save draft"}
      </button>
    </div>
  );
}
