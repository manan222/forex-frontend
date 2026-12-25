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

// Filter row under the table heading, in the same order as the columns.
export function RegisterFilters({ filters, onChange }) {
  const bind = (key) => ({
    value: filters[key] || "",
    onChange: (value) => onChange(key, value),
  });
  return (
    <tr className="filters-row">
      <th />
      <th>
        <TextFilter label="prompt" {...bind("Prompt")} />
      </th>
      <th>
        <TextFilter label="form name" {...bind("Name")} />
      </th>
      <th>
        <TextFilter label="trans type" {...bind("Trans type")} />
      </th>
      <th>
        <SelectFilter
          label="form type"
          options={["Form", "Report"]}
          {...bind("Type")}
        />
      </th>
      <th>
        <SelectFilter
          label="application"
          options={applications}
          {...bind("Application")}
        />
      </th>
      <th>
        <YesNoFilter label="Linked" {...bind("Linked")} />
      </th>
      <th>
        <YesNoFilter label="Active" {...bind("Status")} />
      </th>
    </tr>
  );
}
