import React from "react";

export const approvalStatuses = ["Pending", "Approved", "Cancelled"];
export const transactionStatuses = [
  "",
  "Draft",
  "Pending",
  "Funding",
  "Posted",
  "Approved",
  "Cancelled",
];

// One button per status. An empty status stands for all of them.
export function StatusFilter({
  label,
  statuses,
  value,
  onChange,
  labelOf = (status) => status || "All",
}) {
  return (
    <div className="filters" role="group" aria-label={label}>
      {statuses.map((status) => (
        <button
          key={status}
          aria-pressed={status === value}
          className={status === value ? "selected" : ""}
          onClick={() => onChange(status)}
        >
          {labelOf(status)}
        </button>
      ))}
    </div>
  );
}
