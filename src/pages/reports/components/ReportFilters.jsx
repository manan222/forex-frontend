import React from "react";
import { X } from "lucide-react";
import { countriesOf } from "../buildReport.js";
import { unique } from "../reportFormat.js";
import { CUSTOM, periodDates, periodOf, periods } from "../reportPeriods.js";
import { REPORT } from "../reportTypes.js";
import { SelectFilter } from "./SelectFilter.jsx";

// Reports over a period. The others show balances as of one date.
export const hasPeriod = (report) =>
  ![REPORT.trial, REPORT.payables].includes(report);
const isLedger = (report) => [REPORT.ledger, REPORT.banks].includes(report);

// `onClear` is null while no filter is set.
export function ReportFilters({
  report,
  data,
  source,
  filters,
  onChange,
  onClear,
}) {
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
      {period && (
        <SelectFilter
          label="Period"
          all={false}
          options={periods}
          value={periodOf(filters)}
          // Custom dates are typed in From and To.
          onChange={(name) =>
            name !== CUSTOM && onChange({ ...filters, ...periodDates(name) })
          }
        />
      )}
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
      {onClear && (
        <button type="button" className="outline" onClick={onClear}>
          <X />
          Clear filters
        </button>
      )}
    </div>
  );
}
