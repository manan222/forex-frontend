import React from "react";
import { modules } from "../../../staticData/data.js";
import { useApp } from "../../../app/AppContext.js";
import { TransactionList } from "./TransactionList.jsx";

// The transaction list of the open page. `local` marks types kept only in this
// browser, which never wait for the server.
export function TransactionsPanel({ local = false }) {
  const { view, rows, open, go, can, loading } = useApp();
  return (
    <TransactionList
      view={view}
      rows={rows}
      open={open}
      go={go}
      exportable={can(modules[view], "Print")}
      busy={!local && loading}
      local={local}
    />
  );
}
