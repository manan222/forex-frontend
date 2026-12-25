import React from "react";
import { AlertCircle, Check, ShieldCheck } from "lucide-react";
import { dateKey, day } from "../../../staticData/data.js";
import { checks } from "../../../commonFunctions/ledger.js";

export function LedgerIntegrity({ lines, data }) {
  const results = checks(
    lines.filter((line) => !line.date || line.date <= dateKey()),
    data,
  );
  return (
    <section className="integrity">
      <header>
        <h2>
          <ShieldCheck />
          Ledger integrity
        </h2>
        <small>End of day · {day(dateKey())}</small>
      </header>
      {results.map(([label, issues]) => (
        <div key={label}>
          {issues.length ? (
            <AlertCircle className="red" />
          ) : (
            <Check className="green" />
          )}
          <span>{label}</span>
          <b>{issues.length}</b>
          {issues.length > 0 && <small>{issues.join(", ")}</small>}
        </div>
      ))}
    </section>
  );
}
