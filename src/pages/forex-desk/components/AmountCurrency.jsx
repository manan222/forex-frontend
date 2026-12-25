import React from "react";

// Chooses whether the amount is typed in the foreign currency or in shillings.
export function AmountCurrency({ currency, local, onChange }) {
  return (
    <div className="desk-currency" role="group" aria-label="Amount currency">
      <span>Currency</span>
      <div>
        {[currency, "UGX"].map((code) => {
          const inShillings = code === "UGX";
          return (
            <button
              type="button"
              key={code}
              aria-pressed={local === inShillings}
              onClick={() => local !== inShillings && onChange(inShillings)}
            >
              {code}
            </button>
          );
        })}
      </div>
    </div>
  );
}
