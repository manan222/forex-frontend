import React from "react";
import { useApp } from "../../app/AppContext.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { NewTransactionButton } from "../transactions/components/NewTransactionButton.jsx";
import { TTGuide } from "./components/TTGuide.jsx";
import { TTPaymentsPanel } from "./components/TTPaymentsPanel.jsx";

export function PaymentsContainer() {
  const { title } = useApp();
  return (
    <>
      <PageHeading title={title}>
        <NewTransactionButton label="New TT payment" />
      </PageHeading>
      <TTGuide />
      <TTPaymentsPanel />
    </>
  );
}
