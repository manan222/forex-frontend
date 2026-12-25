import React, { useState } from "react";
import { SaveCancelButtons } from "../../../components/SaveCancelButtons.jsx";

// `options` are the pages the list can be used by.
export function NewListRow({ options, busy, onCreate, onCancel }) {
  const [name, setName] = useState(""),
    [usedBy, setUsedBy] = useState("");
  function onKeyDown(e) {
    if (e.key !== "Escape") return;
    e.preventDefault();
    onCancel();
  }
  return (
    <tr className="editing">
      <td colSpan={3}>
        <form
          className="flex"
          onSubmit={(e) => {
            e.preventDefault();
            onCreate(name.trim(), usedBy);
          }}
        >
          <input
            autoFocus
            aria-label="New list name"
            placeholder="List name"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={onKeyDown}
          />
          <select
            aria-label="Used by"
            value={usedBy}
            onChange={(e) => setUsedBy(e.target.value)}
            onKeyDown={onKeyDown}
          >
            <option value="">Used by</option>
            {options.map(({ name, label }) => (
              <option key={name} value={name}>
                {label}
              </option>
            ))}
          </select>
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
