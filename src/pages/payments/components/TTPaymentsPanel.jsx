import React from "react";
import { useApp } from "../../../app/AppContext.js";
import { modules } from "../../../staticData/data.js";
import { TransactionList } from "../../transactions/components/TransactionList.jsx";
import { canEditRow } from "../../transactions/transactionConfig.js";
import { TTPaymentRow } from "./TTPaymentRow.jsx";

// The TT payment listing, shared by Payments and Approvals. Its columns show what
// a payment is made of, so they are its own rather than the shared transaction ones.
const columns = [
  "Transaction",
  "Date",
  "Transaction #",
  "Company",
  "Send Currency",
  "Receive Currency",
  "Swift Charges",
  "Amount (USD)",
  "Status",
  "Action",
];

// The same columns in the exported file. `amount` is the receiving amount; the
// USD value is priced from the internal rate and cannot be exported as a field.
const exported = [
  "type",
  "date",
  "transNum",
  "company",
  "target",
  "currency",
  "fee",
  "amount",
  "status",
];

// TransactionList reads `view` for the approval status tabs, so Approvals keeps
// its own filter while sharing these columns.
export function TTPaymentsPanel() {
  const { view, rows, open, go, can, loading } = useApp();
  return (
    <TransactionList
      variant="payments"
      view={view}
      rows={rows}
      open={open}
      editable={(row) => canEditRow(row, can)}
      go={go}
      headings={columns}
      Row={TTPaymentRow}
      fields={exported}
      exportable={can(modules[view], "Print")}
      busy={loading}
    />
  );
}
