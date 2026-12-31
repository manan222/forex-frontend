import React from "react";

// Dropdown in an editable table row. `options` are the values no other row has
// taken; the row's own value is always added to them. `textOf` returns the text
// shown for a value.
export function RowSelect({
  label,
  placeholder,
  value,
  options,
  onChange,
  textOf = (option) => option,
}) {
  return (
    <select
      aria-label={label}
      required
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="" disabled>
        {placeholder}
      </option>
      {[value, ...options].filter(Boolean).map((option) => (
        <option key={option} value={option}>
          {textOf(option)}
        </option>
      ))}
    </select>
  );
}
