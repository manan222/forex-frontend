import React from "react";
import { useApp } from "../../app/AppContext.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { NewTransactionButton } from "../transactions/components/NewTransactionButton.jsx";
import { TransactionsPanel } from "../transactions/components/TransactionsPanel.jsx";

export function LoanReceiptsContainer() {
  const { title } = useApp();
  return (
    <>
      <PageHeading title={title}>
        <NewTransactionButton label="New loan receipt" />
      </PageHeading>
      <TransactionsPanel local />
    </>
  );
}
