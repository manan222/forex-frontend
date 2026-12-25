import React from "react";

// Labelled dropdown. `all` adds the empty "All" option.
export function SelectFilter({ label, value, options, all = true, onChange }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {all && <option value="">All</option>}
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}
