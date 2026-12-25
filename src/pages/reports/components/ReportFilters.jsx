import React from "react";
import { countriesOf } from "../buildReport.js";
import { unique } from "../reportFormat.js";
import { REPORT } from "../reportTypes.js";
import { SelectFilter } from "./SelectFilter.jsx";

// Reports over a period. The others show balances as of one date.
export const hasPeriod = (report) =>
  ![REPORT.trial, REPORT.payables].includes(report);
const isLedger = (report) => [REPORT.ledger, REPORT.banks].includes(report);

export function ReportFilters({ report, data, source, filters, onChange }) {
  const bind = (key) => ({
    value: filters[key],
    onChange: (value) => onChange({ ...filters, [key]: value }),
  });
  const date = (key, label) => (
    <label>
      {label}
      <input
        type="date"
        value={filters[key]}
        onChange={(e) => bind(key).onChange(e.target.value)}
      />
    </label>
  );
  const period = hasPeriod(report);
  return (
    <div className="report-filters">
      {period && date("from", "From")}
      {date("to", period ? "To" : "As of")}
      {isLedger(report) && (
        <SelectFilter
          label="Account"
          options={unique(source.map((line) => line.account))}
          {...bind("account")}
        />
      )}
      {![REPORT.trial, REPORT.tt].includes(report) && (
        <SelectFilter
          label="Currency"
          options={unique(source.map((line) => line.currency))}
          {...bind("currency")}
        />
      )}
      {report === REPORT.payables && (
        <SelectFilter
          label="Country"
          options={unique([...countriesOf(data).values(), "Unspecified"])}
          {...bind("country")}
        />
      )}
      {isLedger(report) && (
        <SelectFilter
          label="Display"
          all={false}
          options={["Combined", "USD only", "Original currency"]}
          {...bind("display")}
        />
      )}
      {period && (
        <label>
          Search
          <input
            type="search"
            placeholder="Reference or name"
            value={filters.query}
            onChange={(e) => bind("query").onChange(e.target.value)}
          />
        </label>
      )}
    </div>
  );
}
