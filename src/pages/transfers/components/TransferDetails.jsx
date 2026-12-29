import React from "react";
import { day, fmt } from "../../../staticData/data.js";
import { status } from "../../../components/Status.jsx";
import { voucherLines } from "../../../commonFunctions/transfer.js";
import { money } from "../../transactions/transactionConfig.js";

const lineText = (line) =>
  [
    line.account || "—",
    line.currency,
    line.amount !== "" && line.amount != null ? fmt(line.amount) : "",
    line.rate ? line.rate + " per USD" : "",
    line.usdAmount
      ? "USD " + fmt(line.usdAmount)
      : line.usd
        ? "USD " + fmt(line.usd / 100)
        : "",
  ]
    .filter(Boolean)
    .join(" · ");

// Read-only details of a posted or cancelled transfer.
export function TransferDetails({ record }) {
  const { debits, credits } = voucherLines(record);
  const facts = [
    ["Transaction #", record.id],
    ["Transaction date", record.date && day(record.date)],
    ["Narration", record.note],
  ].filter(([, value]) => value);
  return (
    <section className="entry-card" aria-label="Transfer details">
      <header>
        <div>
          <small>Amount</small>
          <strong>{money(record)}</strong>
        </div>
        {status(record.status)}
      </header>
      <dl>
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h3>Debit</h3>
      <ul>
        {debits.filter(Boolean).map((line, i) => (
          <li key={"debit-" + i}>
            <span>{lineText(line)}</span>
            <b>
              {line.currency} {fmt(line.amount || 0)}
            </b>
          </li>
        ))}
      </ul>
      <h3>Credit</h3>
      <ul>
        {credits.filter(Boolean).map((line, i) => (
          <li key={"credit-" + i}>
            <span>{lineText(line)}</span>
            <b>
              {line.currency} {fmt(line.amount || 0)}
            </b>
          </li>
        ))}
      </ul>
    </section>
  );
}
