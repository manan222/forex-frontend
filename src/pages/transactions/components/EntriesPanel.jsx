import React from "react";
import { useApp } from "../../../app/AppContext.js";
import { useStatusList } from "../../../app/hooks/useStatusList.js";
import { listEntries } from "../../../services/deltaApi.js";
import { modules } from "../../../staticData/data.js";
import { TransactionList } from "./TransactionList.jsx";
import { EntryRow, entryColumns, entryExport } from "./EntryRow.jsx";

const statuses = ["", "Posted", "Draft", "Cancelled"];

// The list of the Expenses or Loan receipts page, with its status tabs. `type` is
// the transaction type the page shows.
export function EntriesPanel({ type }) {
  const { view, rows, open, go, can, loading, latest } = useApp();
  const [filtering, readStatus] = useStatusList("entries", (status) =>
    listEntries(latest.current, type, status),
  );
  return (
    <TransactionList
      view={view}
      rows={rows}
      open={open}
      headings={entryColumns}
      Row={EntryRow}
      fields={entryExport}
      // Drafts open the edit form. Posted and cancelled records open the details card.
      editable={(row) => row.status === "Draft" && can(modules[view], "Edit")}
      go={go}
      exportable={can(modules[view], "Print")}
      busy={loading || filtering}
      statuses={statuses}
      onStatus={readStatus}
    />
  );
}
