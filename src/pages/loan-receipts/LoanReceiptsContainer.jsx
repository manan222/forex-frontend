import React from "react";
import { useApp } from "../../app/AppContext.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { EntriesPanel } from "../transactions/components/EntriesPanel.jsx";
import { NewTransactionButton } from "../transactions/components/NewTransactionButton.jsx";

export function LoanReceiptsContainer() {
  const { title } = useApp();
  return (
    <>
      <PageHeading title={title}>
        <NewTransactionButton label="New loan receipt" />
      </PageHeading>
      <EntriesPanel type="Loan receipt" />
    </>
  );
}
