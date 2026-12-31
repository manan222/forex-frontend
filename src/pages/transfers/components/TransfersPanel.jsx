import React, { useState } from "react";
import { useApp } from "../../../app/AppContext.js";
import { notifyError } from "../../../components/notify.js";
import { listTransfers } from "../../../services/deltaApi.js";
import { modules } from "../../../staticData/data.js";
import { StatusFilter } from "../../transactions/components/StatusFilter.jsx";
import { TransactionList } from "../../transactions/components/TransactionList.jsx";

const statuses = ["", "Posted", "Draft", "Cancelled"];
const kinds = ["JV", "BT", "BR"];
const kindLabels = {
  JV: "Journal",
  BT: "Bank Transfer",
  BR: "Inter-Branch",
};
const columns = [
  "Transaction",
  "Reference",
  "Date",
  "Amount",
  "Status",
  "Action",
];

const isDraft = (row) => String(row.status || "").toLowerCase() === "draft";

// The Journal Voucher listing. Server rows come from Transfers/GetAll with
// transferType JV, BT or BR. Bank transfers stay in this browser when they have
// no server id.
export function TransfersPanel({ kind = "JV", onKind }) {
  const { api, view, rows, open, go, can, loading, latest, setList } = useApp();
  const [status, setStatus] = useState("");
  const [filtering, setFiltering] = useState(false);
  const listed = rows.filter((row) => {
    const type = String(row.transferType || (row.type === "Bank transfer" ? "BT" : "JV")).toUpperCase();
    return type === kind;
  });

  async function load(nextStatus = status, nextKind = kind) {
    if (!api) return;
    setFiltering(true);
    try {
      setList(
        "transfers",
        await listTransfers(latest.current, nextStatus, nextKind),
      );
    } catch (err) {
      notifyError(err.message);
    }
    setFiltering(false);
  }

  return (
    <>
      <StatusFilter
        label="Transfer type"
        statuses={kinds}
        value={kind}
        labelOf={(status) => kindLabels[status] || status}
        onChange={(next) => {
          onKind?.(next);
          load(status, next);
        }}
      />
      <TransactionList
        view={view}
        rows={listed}
        open={open}
        headings={columns}
        editable={(row) => isDraft(row)}
        go={go}
        exportable={can(modules[view], "Print")}
        busy={loading || filtering}
        local={!api}
        statuses={api ? statuses : undefined}
        onStatus={(next) => {
          setStatus(next);
          load(next, kind);
        }}
      />
    </>
  );
}

export { kindLabels };
