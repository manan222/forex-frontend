import React from "react";

// Submit buttons. Their `value` is the status the ticket is saved with, so
// editing keeps the status it has.
export function DeskActions({ record, side, canPost, disabled }) {
  const posted = record.status === "Posted";
  const label = side.toUpperCase();
  return (
    <div className="desk-actions">
      {posted ? (
        <button className="post" value="Posted" disabled={disabled}>
          Edit — {label}
        </button>
      ) : (
        <>
          {canPost && (
            <button className="post" value="Posted" disabled={disabled}>
              Post — {label}
            </button>
          )}
          <button className="outline" value="Draft" disabled={disabled}>
            {record.id ? "Edit draft" : "Save draft"}
          </button>
        </>
      )}
    </div>
  );
}
