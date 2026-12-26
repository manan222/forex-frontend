import React from "react";
import { fmt } from "../../../staticData/data.js";
import { status } from "../../../components/Status.jsx";
import { money } from "../transactionConfig.js";

const keys = [
  "date",
  "approvedOn",
  "bank",
  "localBank",
  "company",
  "beneficiary",
  "destination",
  "purpose",
  "document",
  "account",
  "note",
  "mode",
  "nationality",
];

const labels = { localBank: "UGX account" };

// Read-only record of a posted, pending or cancelled transaction.
export function TradeDetails({ record, exchange }) {
  const text = (key) => {
    if (key === "fee") return record.target + " " + fmt(record.fee);
    if (key === "rate")
      return record.rate + " " + record.target + " / " + record.currency;
    return record[key];
  };
  return (
    <div className="details">
      {status(record.status)}
      {[...keys, ...(exchange ? ["rate", "fee"] : [])]
        .filter((key) => record[key] !== undefined && record[key] !== "")
        .map((key) => (
          <div key={key}>
            <span>{labels[key] || key}</span>
            <b>{text(key)}</b>
          </div>
        ))}
      {record.lines?.map((line, i) => (
        <div key={i}>
          {line.account}
          <b>
            {record.currency} {fmt(line.amount)}
          </b>
        </div>
      ))}
      <div>
        Amount<b>{money(record)}</b>
      </div>
    </div>
  );
}
