import React from "react";
import { day, fmt } from "../../../staticData/data.js";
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
  "transNum",
  "account",
  "note",
  "mode",
  "nationality",
];

const labels = {
  localBank: "UGX account",
  approvedOn: "Approved on",
  transNum: "Document No.",
};

// Read-only record of a posted, pending or cancelled transaction.
export function TradeDetails({ record, exchange }) {
  const text = (key) => {
    if (key === "fee") return record.target + " " + fmt(record.fee);
    if (key === "date" || key === "approvedOn") return day(record[key]);
    if (key === "rate")
      return (
        Number(record.rate).toLocaleString("en-US", {
          maximumFractionDigits: 8,
        }) +
        " " +
        record.target +
        " / " +
        record.currency
      );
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
