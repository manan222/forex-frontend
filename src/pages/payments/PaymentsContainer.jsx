import React from "react";
import { useApp } from "../../app/AppContext.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { NewTransactionButton } from "../transactions/components/NewTransactionButton.jsx";
import { TransactionsPanel } from "../transactions/components/TransactionsPanel.jsx";
import { TTGuide } from "./components/TTGuide.jsx";

export function PaymentsContainer() {
  const { title } = useApp();
  return (
    <>
      <PageHeading title={title}>
        <NewTransactionButton label="New TT payment" />
      </PageHeading>
      <TTGuide />
      <TransactionsPanel />
    </>
  );
}
