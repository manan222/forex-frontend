import React from "react";

// Reports are in USD, so an opening balance or transaction without a rate is left
// out. Say so.
export function MissingRates({ names }) {
  if (!names.length) return null;
  return (
    <p role="alert" className="inline-alert">
      Not included, no USD rate: {names.join(", ")}.
    </p>
  );
}
