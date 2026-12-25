import React from "react";

export function PostingRules() {
  return (
    <details className="rules">
      <summary>Demo posting rules</summary>
      <p>
        All ledgers balance in USD. Rates are currency units per USD. Original
        amounts remain on each account. Drafts and cancellations do not post. TT
        approvals post the client debit first and USD bank funding second.
        Opening balances offset USD opening equity. Historical demo entries
        without a USD leg use the original sample table at 3,675.50 Ugandan
        shillings per USD. The worked example uses 3,800. No automatic
        revaluation is applied.
      </p>
    </details>
  );
}
