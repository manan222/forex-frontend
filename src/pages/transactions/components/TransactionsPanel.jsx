import React from "react";
import { modules } from "../../../staticData/data.js";
import { useApp } from "../../../app/AppContext.js";
import { canEditRow } from "../transactionConfig.js";
import { TransactionList } from "./TransactionList.jsx";

// The transaction list of the open page. `local` marks types kept only in this
// browser, which never wait for the server. `busy` adds a wait of the page, and
// other props, such as the status tabs, go to the list.
export function TransactionsPanel({ local = false, busy = false, ...list }) {
  const { view, rows, open, go, can, loading } = useApp();
  return (
    <TransactionList
      view={view}
      rows={rows}
      open={open}
      editable={(row) => canEditRow(row, can)}
      go={go}
      exportable={can(modules[view], "Print")}
      busy={busy || (!local && loading)}
      local={local}
      {...list}
    />
  );
}
