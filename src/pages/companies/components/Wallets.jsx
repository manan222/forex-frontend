import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { accountLabel, fmt } from "../../../staticData/data.js";
import { clientName } from "../../../commonFunctions/ledger.js";

// Positive ledger units are what the client owes (Dr), negative an advance (Cr).
const balanceText = (units) =>
  fmt(Math.abs(units) / 100) + (units < 0 ? " Cr" : units > 0 ? " Dr" : "");

// Currency accounts of one company. Three show at first.
export function Wallets({ name, wallets, balances }) {
  const [all, setAll] = useState(false);
  const unitsOf = (currency) =>
    balances.find(
      (row) => row.account === clientName(name) && row.currency === currency,
    )?.units || 0;
  return (
    <>
      <div className="company-wallets">
        {wallets.slice(0, all ? undefined : 3).map(({ currency }) => (
          <div key={currency}>
            <small>{accountLabel(name, currency)}</small>
            <strong>
              {currency} {balanceText(unitsOf(currency))}
            </strong>
          </div>
        ))}
      </div>
      {wallets.length > 3 && (
        <button
          className="more-wallets"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? "Show fewer" : "View all " + wallets.length + " accounts"}
          <ChevronDown />
        </button>
      )}
    </>
  );
}
