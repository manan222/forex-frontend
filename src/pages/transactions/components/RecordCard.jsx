import React from "react";
import { status } from "../../../components/Status.jsx";

// Read-only card of a transaction: its amount and status, then `facts` as
// [label, value] pairs. A fact without a value is left out.
export function RecordCard({ amount, state, facts, children }) {
  return (
    <section className="entry-card" aria-label="Transaction details">
      <header>
        <div>
          <small>Amount</small>
          <strong>{amount}</strong>
        </div>
        {status(state)}
      </header>
      <dl>
        {facts
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      {children}
    </section>
  );
}
