import React from "react";
import { Ban, RotateCcw } from "lucide-react";
import { dateKey, day } from "../../../staticData/data.js";
import { RemoveRowButton } from "../../../components/RemoveRowButton.jsx";
import { RowSelect } from "../../../components/RowSelect.jsx";
import { status } from "../../../components/Status.jsx";
import { isRevoked } from "../userRules.js";

// One role of a user. A saved role is revoked instead of removed, so the date
// it was held until stays on record.
export function AssignedRole({
  row,
  number,
  application,
  free,
  onChange,
  onRemove,
}) {
  const revoked = isRevoked(row),
    name = row.Role || "Role " + number;
  return (
    <tr className={revoked ? "off" : ""}>
      <td>
        {row._new ? (
          <RowSelect
            label={"Role for row " + number}
            placeholder="Select role…"
            value={row.Role}
            options={free}
            onChange={(Role) => onChange({ Role })}
          />
        ) : (
          <b>{row.Role}</b>
        )}
      </td>
      <td>{application || "—"}</td>
      <td>{row.Assigned ? day(row.Assigned) : "—"}</td>
      <td>
        {status(revoked ? "Revoked" : "Active")}
        {revoked && row.Revoked && (
          <small className="muted"> {day(row.Revoked)}</small>
        )}
      </td>
      <td>
        {row._new ? (
          <RemoveRowButton name={name} onClick={onRemove} />
        ) : (
          <button
            type="button"
            className="outline small"
            aria-label={(revoked ? "Restore " : "Revoke ") + name}
            onClick={() =>
              onChange(
                revoked
                  ? { Status: "Active", Revoked: undefined }
                  : { Status: "Revoked", Revoked: dateKey() },
              )
            }
          >
            {revoked ? <RotateCcw /> : <Ban />}
            {revoked ? "Restore" : "Revoke"}
          </button>
        )}
      </td>
    </tr>
  );
}
