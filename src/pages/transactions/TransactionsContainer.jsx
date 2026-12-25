import React from "react";
import { useApp } from "../../app/AppContext.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { NewTransactionButton } from "./components/NewTransactionButton.jsx";
import { TransactionsPanel } from "./components/TransactionsPanel.jsx";

export function TransactionsContainer() {
  const { title } = useApp();
  return (
    <>
      <PageHeading title={title}>
        <NewTransactionButton />
      </PageHeading>
      <TransactionsPanel />
    </>
  );
}
