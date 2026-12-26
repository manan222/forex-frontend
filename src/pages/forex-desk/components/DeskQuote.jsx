import React from "react";
import { fmt } from "../../../staticData/data.js";

// Result of the ticket: the other side of the trade and its USD value.
export function DeskQuote({ side, currency, local, amount, rate, quote }) {
  const { units, total, base, valid } = quote;
  const settlement = units * rate;
  // Rounding the foreign units to cents can move the shillings typed in.
  const rounded =
    local && valid && Math.abs(settlement - Number(amount)) >= 0.005;
  return (
    <output className="quote">
      <small>
        {side} · Total ({local ? currency : "UGX"})
      </small>
      <strong>{valid ? fmt(total) : "—"}</strong>
      {rate > 0 && (
        <small>
          1 {currency} = UGX{" "}
          {Number(rate).toLocaleString("en-US", { maximumFractionDigits: 6 })}
        </small>
      )}
      {currency !== "USD" && base.valid && (
        <small>Base amount · USD {fmt(base.usd / 100)}</small>
      )}
      {rounded && <small>Rounded settlement · UGX {fmt(settlement)}</small>}
    </output>
  );
}
