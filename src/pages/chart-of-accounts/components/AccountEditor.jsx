import React from "react";
import {
  SaveCancelButtons,
  rowKeys,
} from "../../../components/SaveCancelButtons.jsx";
import { StatusCheck } from "../../../components/StatusCheck.jsx";

// An account being added or edited in its table row.
export function AccountEditor({
  value,
  code,
  level,
  extraCell,
  busy,
  onChange,
  onSave,
  onCancel,
}) {
  const onKeyDown = rowKeys(onSave, onCancel);
  return (
    <tr className="editing">
      <td>
        <SaveCancelButtons
          saveLabel="Save account"
          cancelLabel="Cancel edit"
          busy={busy}
          onSave={onSave}
          onCancel={onCancel}
        />
      </td>
      {extraCell && <td />}
      <td className="code">{code || "—"}</td>
      <td>
        <input
          autoFocus
          aria-label={"Level " + level + " account name"}
          maxLength={80}
          value={value.Name}
          onKeyDown={onKeyDown}
          onChange={(e) => onChange({ ...value, Name: e.target.value })}
        />
      </td>
      <td>
        <StatusCheck
          value={value.Status}
          onKeyDown={onKeyDown}
          onChange={(Status) => onChange({ ...value, Status })}
        />
      </td>
    </tr>
  );
}
