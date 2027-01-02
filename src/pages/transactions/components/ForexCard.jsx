import React from "react";
import { day, fmt } from "../../../staticData/data.js";
import { money } from "../transactionConfig.js";
import { RecordCard } from "./RecordCard.jsx";

const rate = (value) =>
  Number(value) > 0 &&
  Number(value).toLocaleString("en-US", { maximumFractionDigits: 8 });

// Read-only card of a Forex desk ticket. A USD ticket has no separate USD rates.
export function ForexCard({ record }) {
  const { currency, target } = record;
  const settlement =
    record.settlement || Number(record.amount) * Number(record.rate);
  const foreign = currency !== "USD";
  return (
    <RecordCard
      amount={money(record)}
      state={record.status}
      facts={[
        ["Trans type", record.type],
        ["Transaction date", record.date && day(record.date)],
        ["Document No.", record.id],
        [target + " amount", settlement > 0 && target + " " + fmt(settlement)],
        [`Rate (${target}/${currency})`, rate(record.rate)],
        [`Rate (${currency}/USD)`, foreign && rate(record.foreignRate)],
        [`Rate (${target}/USD)`, foreign && rate(record.usdRate)],
        ["Foreign account", record.bank],
        ["Settlement account", record.localBank],
        ["Narration", record.note],
      ]}
    />
  );
}
