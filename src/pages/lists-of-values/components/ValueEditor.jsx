import React from "react";
import {
  SaveCancelButtons,
  rowKeys,
} from "../../../components/SaveCancelButtons.jsx";
import { StatusCheck } from "../../../components/StatusCheck.jsx";

// A value being added or edited in its table row. A saved code never changes,
// and system values keep their name and status: posting rules read them.
export function ValueEditor({
  list,
  value,
  original,
  busy,
  suggest,
  onChange,
  onSave,
  onCancel,
}) {
  const editing = !!original,
    system = !!original?.system;
  const onKeyDown = rowKeys(onSave, onCancel);
  return (
    <tr className="editing">
      <td className="act">
        <SaveCancelButtons
          saveLabel="Save value"
          cancelLabel="Cancel edit"
          busy={busy}
          onSave={onSave}
          onCancel={onCancel}
        />
      </td>
      <td>
        <input
          autoFocus={!editing}
          className="code-input"
          aria-label={list + " code"}
          maxLength={10}
          disabled={editing}
          value={value.Code || ""}
          onKeyDown={onKeyDown}
          onChange={(e) =>
            onChange({ ...value, Code: e.target.value.toUpperCase() })
          }
        />
      </td>
      <td>
        <input
          autoFocus={editing && !system}
          aria-label={list + " value"}
          maxLength={60}
          disabled={system}
          value={value.Value}
          onKeyDown={onKeyDown}
          onChange={(e) => onChange({ ...value, Value: e.target.value })}
          onBlur={() => {
            // Suggest a code from the description when none is entered.
            const name = value.Value.trim();
            if (!editing && !value.Code && name)
              onChange({ ...value, Code: suggest(name) });
          }}
        />
      </td>
      <td>
        <StatusCheck
          value={value.Status}
          disabled={system}
          onKeyDown={onKeyDown}
          onChange={(Status) => onChange({ ...value, Status })}
        />
      </td>
      <td />
    </tr>
  );
}
