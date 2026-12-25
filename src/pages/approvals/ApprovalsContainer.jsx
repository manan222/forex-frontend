import React from "react";
import { useApp } from "../../app/AppContext.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { TTGuide } from "../payments/components/TTGuide.jsx";
import { TransactionsPanel } from "../transactions/components/TransactionsPanel.jsx";

// TT payments by approval status. Opening one shows its next authorisation.
export function ApprovalsContainer() {
  const { title } = useApp();
  return (
    <>
      <PageHeading title={title} />
      <TTGuide />
      <TransactionsPanel />
    </>
  );
}
