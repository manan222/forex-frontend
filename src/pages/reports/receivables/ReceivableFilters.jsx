import React from "react";
import { Search } from "lucide-react";
import { unique } from "../reportFormat.js";

function NamedSelect({ name, options, value, onChange }) {
  return (
    <select
      aria-label={name}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">All {name}</option>
      {unique(options).map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  );
}

export function ReceivableFilters({ accounts, filters, onChange, onClear }) {
  const set = (key) => (value) => onChange({ ...filters, [key]: value });
  return (
    <div className="ar-tools">
      <div>
        <Search />
        <input
          aria-label="Search clients"
          type="search"
          placeholder="Search name or code"
          value={filters.query}
          onChange={(e) => set("query")(e.target.value)}
        />
      </div>
      <NamedSelect
        name="currencies"
        options={accounts.map((row) => row.currency)}
        value={filters.currency}
        onChange={set("currency")}
      />
      <NamedSelect
        name="countries"
        options={accounts.map((row) => row.client.country)}
        value={filters.country}
        onChange={set("country")}
      />
      {onClear && <button onClick={onClear}>Clear filters</button>}
    </div>
  );
}
