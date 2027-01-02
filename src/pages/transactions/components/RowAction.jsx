import React from "react";

// The Edit or View button of a listed transaction. It needs no handler: the
// click reaches the row, which opens the record.
export function RowAction({ editable, name }) {
  const action = editable ? "Edit" : "View";
  return (
    <button type="button" aria-label={action + " " + name}>
      {action}
    </button>
  );
}
