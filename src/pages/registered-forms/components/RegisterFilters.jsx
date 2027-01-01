import React from "react";
import { applications } from "../../../staticData/data.js";
import { listNamesOf, lov } from "../../../commonFunctions/lists.js";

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

function filterOf(key, label, data, props) {
  if (key === "Application")
    return (
      <SelectFilter
        label={label}
        options={listNamesOf(data, "Application", "", applications)}
        {...props}
      />
    );
  if (key === "Linked")
    return (
      <SelectFilter
        label={label}
        options={lov(data, "Yes no").options}
        {...props}
      />
    );
  if (key === "Status")
    return (
      <SelectFilter
        label={label}
        options={lov(data, "Status").options}
        {...props}
      />
    );
  return <TextFilter label={label.toLowerCase()} {...props} />;
}

// Filter row under the table heading, one filter per column.
export function RegisterFilters({ columns, filters, data, onChange }) {
  return (
    <tr className="filters-row">
      <th />
      {columns.map(([key, label]) => (
        <th key={key}>
          {filterOf(key, label, data, {
            value: filters[key] || "",
            onChange: (value) => onChange(key, value),
          })}
        </th>
      ))}
    </tr>
  );
}
