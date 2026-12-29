import React from "react";
import { useApp } from "../../app/AppContext.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { NewTransactionButton } from "../transactions/components/NewTransactionButton.jsx";
import { NewTransferButton } from "./components/NewTransferButton.jsx";
import { TransfersPanel } from "./components/TransfersPanel.jsx";

export function TransfersContainer() {
  const { title } = useApp();
  return (
    <>
      <PageHeading title={title} fast>
        <NewTransferButton />
        <NewTransactionButton className="outline" />
      </PageHeading>
      <TransfersPanel />
    </>
  );
}
