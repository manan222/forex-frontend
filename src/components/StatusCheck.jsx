import React from "react";

// Active / Inactive checkbox used in editable table rows.
export function StatusCheck({ value, onChange, ...props }) {
  const active = value !== "Inactive";
  return (
    <label className="check status-check">
      <input
        type="checkbox"
        checked={active}
        onChange={(e) => onChange(e.target.checked ? "Active" : "Inactive")}
        {...props}
      />
      {active ? "Active" : "Inactive"}
    </label>
  );
}
