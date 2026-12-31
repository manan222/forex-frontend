import React from "react";
import { AlertCircle, Check, ShieldCheck } from "lucide-react";
import { dateKey, day } from "../../../staticData/data.js";
import { checks } from "../../../commonFunctions/ledger.js";

export function LedgerIntegrity({ lines, data }) {
  const results = checks(
    lines.filter((line) => !line.date || line.date <= dateKey()),
    data,
  );
  const total = results.reduce((sum, [, issues]) => sum + issues.length, 0);
  return (
    <section className="integrity">
      <header>
        <div>
          <h2>
            <ShieldCheck />
            Ledger integrity
          </h2>
          <small>End of day · {day(dateKey())}</small>
        </div>
        <span className={"badge " + (total ? "issues" : "Posted")}>
          {total
            ? total + (total === 1 ? " issue to review" : " issues to review")
            : "All checks passed"}
        </span>
      </header>
      <div className="integrity-grid">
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
      </div>
    </section>
  );
}
