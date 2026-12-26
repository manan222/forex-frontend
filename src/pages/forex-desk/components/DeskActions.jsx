import React from "react";

// Submit buttons, Save draft first in the Tab order. Their `value` is the status the ticket is saved with.
export function DeskActions({ saved, side, canPost, disabled, postable }) {
  return (
    <div className="desk-actions">
      <button className="outline" value="Draft" disabled={disabled}>
        {saved ? "Update draft" : "Save draft"}
      </button>
      {canPost && (
        <button
          className="post"
          value="Posted"
          disabled={disabled || !postable}
        >
          Post — {side.toUpperCase()}
        </button>
      )}
    </div>
  );
}
