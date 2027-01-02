import React from "react";
import { day, fmt } from "../../../staticData/data.js";
import { money } from "../transactionConfig.js";
import { RecordCard } from "./RecordCard.jsx";

// Read-only card of an expense or loan receipt. `baseCents` is its value in US
// cents.
export function EntryCard({ record, baseCents }) {
  const { currency, usdRate, lines = [] } = record;
  const foreign = currency !== "USD";
  const facts = [
    ["Transaction date", record.date && day(record.date)],
    ["Document No.", record.transNum],
    ["Bank", record.bank],
    ["Account", !lines.length && record.account], // Older records have no lines.
    [
      "Ex. rate · " + currency + " per USD",
      foreign &&
        usdRate > 0 &&
        Number(usdRate).toLocaleString("en-US", { maximumFractionDigits: 8 }),
    ],
    ["Base amount", foreign && baseCents > 0 && "USD " + fmt(baseCents / 100)],
    ["Description", record.note],
  ];
  return (
    <RecordCard amount={money(record)} state={record.status} facts={facts}>
      {lines.length > 0 && (
        <>
          <h3>Account breakdown</h3>
          <ul>
            {lines.map((line, i) => (
              <li key={i}>
                <span>{line.account || "—"}</span>
                <b>
                  {currency} {fmt(line.amount)}
                </b>
              </li>
            ))}
          </ul>
        </>
      )}
    </RecordCard>
  );
}
