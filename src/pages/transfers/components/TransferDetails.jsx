import React from "react";
import { day, fmt as format } from "../../../staticData/data.js";
import { status } from "../../../components/Status.jsx";
import {
  AMOUNT_DECIMALS,
  voucherLines,
} from "../../../commonFunctions/transfer.js";
import { viewLineAmounts, viewSideUsd } from "../viewAmounts.js";
import { transferNumber } from "../voucher.js";

const fmt = (value) => format(value, AMOUNT_DECIMALS);
const lineText = (line) =>
  [line.account || "—", line.currency].filter(Boolean).join(" · ");

const amountText = (line, side, baseCurrency) => {
  const { original, inCurrency, inUsd } = viewLineAmounts(
    line,
    side,
    baseCurrency,
  );
  return (
    original + " " + fmt(inCurrency) + " · " + baseCurrency + " " + fmt(inUsd)
  );
};

// Read-only details of a transfer that cannot be edited. Each line shows the
// original currency and the same base currency. Debit, credit and difference
// use that base currency.
export function TransferDetails({ record, baseCurrency = "USD" }) {
  const { debits, credits } = voucherLines(record);
  const debitTotal = viewSideUsd(debits, "debit");
  const creditTotal = viewSideUsd(credits, "credit");
  const debit = debitTotal / 1000;
  const credit = creditTotal / 1000;
  const difference = Math.abs(debitTotal - creditTotal) / 1000;
  const facts = [
    ["Transaction #", transferNumber(record)],
    ["Transaction date", record.date && day(record.date)],
    ["Narration", record.note],
    ["Currency", baseCurrency],
    ["Debit", baseCurrency + " " + fmt(debit)],
    ["Credit", baseCurrency + " " + fmt(credit)],
    ["Difference", baseCurrency + " " + fmt(difference)],
  ].filter(([, value]) => value);
  const lines = (side, list) => (
    <>
      <h3>{side}</h3>
      <ul>
        {list.filter(Boolean).map((line, i) => (
          <li key={side + "-" + i}>
            <span>{lineText(line)}</span>
            <b>{amountText(line, side.toLowerCase(), baseCurrency)}</b>
          </li>
        ))}
      </ul>
    </>
  );
  return (
    <section className="entry-card" aria-label="Transfer details">
      <header>
        <div>
          <small>Amount</small>
          <strong>
            {baseCurrency} {fmt(debit)}
          </strong>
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
      {lines("Debit", debits)}
      {lines("Credit", credits)}
    </section>
  );
}
