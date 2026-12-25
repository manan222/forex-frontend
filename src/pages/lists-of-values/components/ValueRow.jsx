import React from "react";
import { ArrowDown, ArrowUp, Lock, Pencil } from "lucide-react";
import { status } from "../../../components/Status.jsx";

export function ValueRow({
  value,
  first,
  last,
  canEdit,
  disabled,
  onEdit,
  onMove,
}) {
  const inactive = value.Status === "Inactive";
  return (
    <tr className={inactive ? "off" : ""}>
      <td className="act">
        {canEdit && (
          <button
            type="button"
            className="icon-button"
            aria-label={"Edit " + value.Value}
            disabled={disabled}
            onClick={onEdit}
          >
            <Pencil />
          </button>
        )}
      </td>
      <td className="code">{value.Code}</td>
      <td>
        {value.Value}
        {value.system && (
          <span className="tab-count system" data-tooltip="Used by posting rules">
            <Lock aria-hidden="true" />
            System
          </span>
        )}
      </td>
      <td>{status(inactive ? "Inactive" : "Active")}</td>
      <td>
        {canEdit && (
          <span className="flex order">
            <button
              type="button"
              className="icon-button"
              aria-label={"Move " + value.Value + " up"}
              disabled={disabled || first}
              onClick={() => onMove(-1)}
            >
              <ArrowUp />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label={"Move " + value.Value + " down"}
              disabled={disabled || last}
              onClick={() => onMove(1)}
            >
              <ArrowDown />
            </button>
          </span>
        )}
      </td>
    </tr>
  );
}
