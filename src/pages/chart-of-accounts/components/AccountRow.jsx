import React from "react";
import { Pencil } from "lucide-react";
import { status } from "../../../components/Status.jsx";

const natureLabel = {
  Assets: "Asset",
  Liabilities: "Liability",
  Equity: "Equity",
  Income: "Income",
  Expenses: "Expense",
};

// `actions` is false on level 1, whose accounts are fixed.
export function AccountRow({
  account,
  actions,
  selected,
  extra,
  onSelect,
  onEdit,
  editDisabled,
}) {
  const inactive = account.Status === "Inactive";
  // The whole row selects, so buttons inside it must not trigger it again.
  const only = (action) => (e) => {
    e.stopPropagation();
    action();
  };
  const select = () => onSelect(account.Code);
  return (
    <tr
      className={(selected ? "selected " : "") + (inactive ? "off" : "")}
      onClick={onSelect ? select : undefined}
    >
      {actions && (
        <td className="act">
          {onEdit && (
            <button
              type="button"
              className="icon-button"
              aria-label={"Edit " + account.Name}
              disabled={editDisabled}
              onClick={only(() => onEdit(account))}
            >
              <Pencil />
            </button>
          )}
        </td>
      )}
      {extra && <td>{extra(account)}</td>}
      <td className="code">{account.Code}</td>
      <td>
        {onSelect ? (
          <button
            type="button"
            className="rowlink"
            aria-pressed={selected}
            onClick={only(select)}
          >
            {account.Name}
          </button>
        ) : (
          account.Name
        )}
      </td>
      <td>
        {account.Level === 1
          ? natureLabel[account.Nature]
          : status(inactive ? "Inactive" : "Active")}
      </td>
    </tr>
  );
}
