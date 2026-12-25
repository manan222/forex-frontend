import React from "react";

// Customer copy only: `copy` comes from the allowlist in commonFunctions/tt.js.
export function PaymentSummary({ copy }) {
  return (
    <div className="confirmation-grid">
      {[
        ["Transfer details", copy.details],
        ["Payment breakdown", copy.pricing],
      ].map(([title, items]) => (
        <div key={title}>
          <h2>{title}</h2>
          <dl>
            {items.map(([key, v]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}
