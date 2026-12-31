import React from "react";
import { applications } from "../../../staticData/data.js";

function TextFilter({ label, value, onChange }) {
  return (
    <input
      type="search"
      aria-label={"Filter by " + label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
function SelectFilter({ label, options, value, onChange }) {
  return (
    <select
      aria-label={"Filter by " + label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">All</option>
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  );
}
function YesNoFilter({ label, value, onChange }) {
  return (
    <div className="seg" role="group" aria-label={label + " filter"}>
      {["", "Yes", "No"].map((option) => (
        <button
          type="button"
          key={option || "all"}
          aria-pressed={value === option}
          className={value === option ? "on" : ""}
          onClick={() => onChange(option)}
        >
          {option || "All"}
        </button>
      ))}
    </div>
  );
}

function filterOf(key, label, props) {
  if (key === "Application")
    return <SelectFilter label={label} options={applications} {...props} />;
  if (key === "Linked") return <YesNoFilter label={label} {...props} />;
  if (key === "Status") return <YesNoFilter label="Active" {...props} />;
  return <TextFilter label={label.toLowerCase()} {...props} />;
}

// Filter row under the table heading, one filter per column.
export function RegisterFilters({ columns, filters, onChange }) {
  return (
    <tr className="filters-row">
      <th />
      {columns.map(([key, label]) => (
        <th key={key}>
          {filterOf(key, label, {
            value: filters[key] || "",
            onChange: (value) => onChange(key, value),
          })}
        </th>
      ))}
    </tr>
  );
}
