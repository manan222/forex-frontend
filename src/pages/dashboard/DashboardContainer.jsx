import React from "react";
import { Building2, Send } from "lucide-react";
import { useApp } from "../../app/AppContext.js";
import { CardSkeleton } from "../../components/Loaders.jsx";
import { PageHeading } from "../../components/PageHeading.jsx";
import { CompanyDialog } from "../companies/CompanyDialog.jsx";
import { NewTransactionButton } from "../transactions/components/NewTransactionButton.jsx";
import { TransactionsPanel } from "../transactions/components/TransactionsPanel.jsx";
import { NewTransferButton } from "../transfers/components/NewTransferButton.jsx";
import { Rates } from "./components/Rates.jsx";
import { Volume } from "./components/Volume.jsx";

export function DashboardContainer() {
  const {
    title,
    can,
    data,
    rows,
    loading,
    load,
    catalogs,
    modal,
    show,
    create,
    allowedTypes,
  } = useApp();
  async function createCompany() {
    // The Dashboard does not list companies. Load them first so the form can
    // suggest a free account code.
    const ready = await load(
      async () => {
        await Promise.all([
          catalogs.lookups(["Account type", "Country", "Currency"]),
          catalogs.companies(),
        ]);
        return true;
      },
      { title: "Create company account", wide: true },
    );
    if (ready) show({ company: true });
  }
  return (
    <>
      <PageHeading title={title} fast>
        {can("Companies") && can("Companies", "Create") && (
          <button className="outline" onClick={createCompany}>
            <Building2 />
            Create company account
          </button>
        )}
        {allowedTypes.includes("TT payment") && (
          <button className="outline" onClick={() => create("TT payment")}>
            <Send />
            TT Payment
          </button>
        )}
        <NewTransferButton transferType="JV" />
        <NewTransactionButton className="outline" />
      </PageHeading>
      {loading ? (
        <CardSkeleton />
      ) : (
        <div className="overview">
          <Volume rows={rows} data={data} />
          <Rates open={() => show("rates")} />
        </div>
      )}
      <TransactionsPanel />
      {modal?.company && <CompanyDialog />}
    </>
  );
}
