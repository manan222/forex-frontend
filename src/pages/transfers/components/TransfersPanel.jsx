import React from "react";
import { useApp } from "../../../app/AppContext.js";
import { useStatusList } from "../../../app/hooks/useStatusList.js";
import { listTransfers } from "../../../services/deltaApi.js";
import { modules } from "../../../staticData/data.js";
import { TransactionList } from "../../transactions/components/TransactionList.jsx";

const statuses = ["", "Posted", "Draft", "Cancelled"];
const columns = [
  "Transaction",
  "Transaction#",
  "Date",
  "Amount",
  "Status",
  "Action",
];

// The same columns in the exported file.
const exported = [
  "transNum",
  "type",
  "date",
  "currency",
  "amount",
  "accounts",
  "status",
];

const isDraft = (row) => String(row.status || "").toLowerCase() === "draft";

// The Transfers listing. Server rows come from Transfers/GetAll. Bank transfers
// stay in this browser and remain on the list.
export function TransfersPanel() {
  const { api, view, rows, open, go, can, loading, latest } = useApp();
  const [filtering, readStatus] = useStatusList("transfers", (status) =>
    listTransfers(latest.current, status),
  );
  return (
    <TransactionList
      view={view}
      rows={rows}
      open={open}
      headings={columns}
      fields={exported}
      // Drafts show Edit and open the form. Posted and cancelled rows show View.
      editable={(row) => isDraft(row)}
      go={go}
      exportable={can(modules[view], "Print")}
      busy={loading || filtering}
      local={!api}
      statuses={api ? statuses : undefined}
      onStatus={readStatus}
    />
  );
}
