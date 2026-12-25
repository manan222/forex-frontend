import React from "react";
import { ArrowRightLeft } from "lucide-react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { replaceRecord } from "../../app/records.js";
import { VIEW } from "../../app/views.js";
import { getBank, saveBank } from "../../services/deltaApi.js";
import { AddButton } from "../../components/AddButton.jsx";
import { PageHeading } from "../../components/PageHeading.jsx";
import { TransactionList } from "../transactions/components/TransactionList.jsx";
import { BankForm } from "./components/BankForm.jsx";
import { BankList } from "./components/BankList.jsx";

export function BanksContainer() {
  const app = useApp();
  const { api, title, can, load, catalogs, modal, show, close } = app;
  const data = usePageData("Banks");
  const lookups = () => catalogs.lookups(["Bank type", "Status"]);

  async function add() {
    const ready = await load(
      async () => {
        await lookups();
        return true;
      },
      { title: "Add bank account", wide: true },
    );
    if (ready) show({ row: {} });
  }
  async function edit(bank) {
    const row = await load(
      async () => {
        if (!api || !bank.id) return bank;
        const [remote] = await Promise.all([getBank(bank.id), lookups()]);
        return {
          ...bank,
          ...remote,
          // The server may return these empty. Keep the listed values then.
          "Opening date": remote["Opening date"] || bank["Opening date"],
          "Opening balance":
            remote["Opening balance"] ?? bank["Opening balance"],
          usdRate: remote.usdRate ?? bank.usdRate,
        };
      },
      { title: "Banks", wide: true },
    );
    if (row) show({ row });
  }
  async function save(bank) {
    const opened = modal.row;
    const saved = api
      ? {
          ...bank,
          ...(await saveBank(
            { ...bank, id: opened.id || bank.id },
            app.userId,
          )),
        }
      : bank;
    const Banks = replaceRecord(data.Banks, opened, saved);
    if (api) app.setList("Banks", Banks);
    app.update({ Banks }, "Bank account saved");
  }

  const canTransfer = can("Transfers");
  return (
    <>
      <PageHeading title={title} fast>
        {canTransfer && can("Transfers", "Create") && (
          <button
            className="outline"
            onClick={() => app.create("Bank transfer")}
          >
            <ArrowRightLeft />
            Interbank transfer
          </button>
        )}
        {can("Banks", "Create") && (
          <AddButton onClick={add}>Add bank account</AddButton>
        )}
      </PageHeading>
      <BankList
        data={data}
        busy={app.loading}
        onEdit={can("Banks", "Edit") ? edit : null}
      />
      {canTransfer && (
        <div className="bank-history">
          <h2>Interbank transfers</h2>
          <TransactionList
            view={VIEW.transfers}
            rows={app.rows.filter((row) => row.type === "Bank transfer")}
            open={app.open}
            go={app.go}
            exportable={can("Transfers", "Print")}
          />
        </div>
      )}
      {modal?.row && (
        <BankForm row={modal.row} data={data} save={save} close={close} />
      )}
    </>
  );
}
