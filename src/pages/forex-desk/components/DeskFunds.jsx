import React from "react";
import { fmt } from "../../../staticData/data.js";
import { deskBalance } from "../../../commonFunctions/ledger.js";

const symbols = { USD: "US$", UGX: "USh " };

// Balance of the dealer account in the traded currency and in shillings.
export function DeskFunds({ data, bank, currency }) {
  return (
    <div className="funds">
      {[currency, "UGX"].map((code) => {
        const balance = deskBalance(data, bank, code);
        const decimals = code === "UGX" && Number.isInteger(balance) ? 0 : 2;
        return (
          <section key={code}>
            <small>
              {balance < 0 ? "Balance" : "Available"} {code}
            </small>
            <strong>
              {symbols[code] || code + " "}
              {fmt(balance, decimals)}
            </strong>
          </section>
        );
      })}
    </div>
  );
}
