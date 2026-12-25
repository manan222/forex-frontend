import React, { useState } from "react";
import { SaveCancelButtons } from "../../../components/SaveCancelButtons.jsx";

export function NewListRow({ busy, onCreate, onCancel }) {
  const [name, setName] = useState("");
  return (
    <tr className="editing">
      <td colSpan={3}>
        <form
          className="flex"
          onSubmit={(e) => {
            e.preventDefault();
            onCreate(name.trim());
          }}
        >
          <input
            autoFocus
            aria-label="New list name"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Escape") return;
              e.preventDefault();
              onCancel();
            }}
          />
          <SaveCancelButtons
            saveLabel="Create list"
            cancelLabel="Cancel new list"
            busy={busy}
            onCancel={onCancel}
          />
        </form>
      </td>
    </tr>
  );
}
