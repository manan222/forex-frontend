import React, { useRef } from "react";
import { useApp } from "../../../app/AppContext.js";
import { useStatusList } from "../../../app/hooks/useStatusList.js";
import { listTransfers } from "../../../services/deltaApi.js";
import { modules } from "../../../staticData/data.js";
import { StatusFilter } from "../../transactions/components/StatusFilter.jsx";
import { TransactionList } from "../../transactions/components/TransactionList.jsx";
import { canEditRow } from "../../transactions/transactionConfig.js";

const statuses = ["", "Posted", "Draft", "Cancelled"];
const kinds = ["JV", "BT", "BR"];
const kindLabels = {
  JV: "Journal",
  BT: "Bank Transfer",
  BR: "Inter-Branch",
};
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

// The Journal Voucher listing. Server rows come from Transfers/GetAll with
// transferType JV, BT or BR. Bank transfers stay in this browser when they have
// no server id.
export function TransfersPanel({ kind = "JV", onKind }) {
  const { api, view, rows, open, go, can, loading, latest, lists } = useApp();
  const kindRef = useRef(kind);
  kindRef.current = kind;
  const [filtering, readStatus] = useStatusList("transfers", (status) =>
    listTransfers(latest.current, status, kindRef.current),
  );
  const listed = rows.filter((row) => {
    const type = String(
      row.transferType || (row.type === "Bank transfer" ? "BT" : "JV"),
    ).toUpperCase();
    return type === kind;
  });

  return (
    <>
      <StatusFilter
        label="Transfer type"
        statuses={kinds}
        value={kind}
        labelOf={(status) => kindLabels[status] || status}
        onChange={(next) => {
          onKind?.(next);
          kindRef.current = next;
          readStatus(lists.transfersStatus || "");
        }}
      />
      <TransactionList
        view={view}
        rows={listed}
        open={open}
        headings={columns}
        fields={exported}
        // A draft shows Edit and opens the form, when the role has the Edit right.
        // Other rows show View.
        editable={(row) => canEditRow(row, can)}
        go={go}
        exportable={can(modules[view], "Print")}
        busy={loading || filtering}
        local={!api}
        statuses={api ? statuses : undefined}
        onStatus={readStatus}
      />
    </>
  );
}

export { kindLabels };
