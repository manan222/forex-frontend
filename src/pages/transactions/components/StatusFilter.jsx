import React from "react";

const approvalStatuses = ["Pending", "Approved", "Cancelled"];
const transactionStatuses = [
  "",
  "Draft",
  "Pending",
  "Funding",
  "Posted",
  "Approved",
  "Cancelled",
];

export function StatusFilter({ approvals, value, onChange }) {
  const label = (status) =>
    approvals && status === "Cancelled" ? "Canceled" : status || "All statuses";
  return (
    <div
      className="filters"
      role="group"
      aria-label={approvals ? "Approval status" : "Transaction status"}
    >
      {(approvals ? approvalStatuses : transactionStatuses).map((status) => (
        <button
          key={status}
          aria-pressed={status === value}
          className={status === value ? "selected" : ""}
          onClick={() => onChange(status)}
        >
          {label(status)}
        </button>
      ))}
    </div>
  );
}
