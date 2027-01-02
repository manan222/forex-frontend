import React from "react";
import { useApp } from "../../app/AppContext.js";
import { useStatusList } from "../../app/hooks/useStatusList.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { listTransactions } from "../../services/deltaApi.js";
import { NewTransactionButton } from "./components/NewTransactionButton.jsx";
import { TransactionsPanel } from "./components/TransactionsPanel.jsx";

// The status tabs. The empty one shows every transaction.
const statuses = ["", "Posted", "Draft", "Cancelled"];

export function TransactionsContainer() {
  const { title } = useApp();
  const [filtering, readStatus] = useStatusList("transactions", (status) =>
    listTransactions(status),
  );
  return (
    <>
      <PageHeading title={title}>
        <NewTransactionButton />
      </PageHeading>
      <TransactionsPanel
        busy={filtering}
        statuses={statuses}
        onStatus={readStatus}
      />
    </>
  );
}
