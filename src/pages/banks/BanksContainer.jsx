import React, { useState } from "react";
import { ArrowRightLeft } from "lucide-react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { detailsOr, orElse } from "../../app/hooks/optional.js";
import { useRecordForm } from "../../app/hooks/useRecordForm.js";
import { VIEW } from "../../app/views.js";
import {
  getBank,
  listBanks,
  listGlAccounts,
  saveBank,
} from "../../services/deltaApi.js";
import { AddButton } from "../../components/AddButton.jsx";
import { notifyError } from "../../components/notify.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { StatusFilter } from "../transactions/components/StatusFilter.jsx";
import { TransactionList } from "../transactions/components/TransactionList.jsx";
import { demoGlAccounts, nextBankCode } from "./bankRules.js";
import { BankForm } from "./components/BankForm.jsx";
import { BankList } from "./components/BankList.jsx";

const bankTabs = ["Bank", "Branch"];
const bankKind = (bank) =>
  /branch/i.test(bank.Use || bank.bankUse || "") ? "Branch" : "Bank";

export function BanksContainer() {
  const app = useApp();
  const { api, title, can, catalogs, modal, close } = app;
  const form = useRecordForm("Banks");
  const data = usePageData("Banks");
  const [kind, setKind] = useState("Bank");
  const [serverAccounts, setServerAccounts] = useState([]);
  const glAccounts = api ? serverAccounts : demoGlAccounts(data);
  // The lists behind the form's dropdowns.
  const choices = () =>
    Promise.all([
      catalogs.lookups([
        "Currency",
        "Bank type",
        "Bank use",
        "Yes no",
        "Status",
      ]),
      api && orElse(listGlAccounts().then(setServerAccounts), null),
    ]);

  const add = () =>
    form.open("Add bank account", async () => {
      await choices();
      return {};
    });
  const edit = (bank) =>
    form.open("Banks", async () => {
      if (!api || !bank.id) return bank;
      const [remote] = await Promise.all([
        detailsOr(getBank(bank.id), bank),
        choices(),
      ]);
      return {
        ...bank,
        ...remote,
        // The server may return these empty. Keep the listed values then.
        "Opening date": remote["Opening date"] || bank["Opening date"],
        "Opening balance": remote["Opening balance"] ?? bank["Opening balance"],
        usdRate: remote.usdRate ?? bank.usdRate,
      };
    });
  async function save(bank) {
    const opened = modal.row;
    const saved = api
      ? await saveBank({ ...bank, id: opened.id || bank.id }, app.userId)
      : {
          ...bank,
          "Bank code": bank["Bank code"] || nextBankCode(data.Banks),
        };
    form.store(opened, saved, "Bank account saved");
  }

  const canTransfer = can("Transfers");
  return (
    <>
      <PageHeading title={title} fast>
        {canTransfer && can("Transfers", "Create") && (
          <button
            className="outline"
            onClick={() => app.create("Bank transfer", { transferType: "BT" })}
          >
            <ArrowRightLeft />
            Bank transfer
          </button>
        )}
        {can("Banks", "Create") && (
          <AddButton onClick={add}>Add bank account</AddButton>
        )}
      </PageHeading>
      <StatusFilter
        label="Bank master"
        statuses={bankTabs}
        value={kind}
        onChange={async (next) => {
          setKind(next);
          if (!api) return;
          try {
            const remote = await listBanks(next);
            app.setList("Banks", [
              ...data.Banks.filter((bank) => bankKind(bank) !== next),
              ...remote,
            ]);
          } catch (err) {
            notifyError(err.message);
          }
        }}
      />
      <BankList
        data={data}
        rows={data.Banks.filter((bank) => bankKind(bank) === kind)}
        busy={app.loading}
        onEdit={can("Banks", "Edit") ? edit : null}
      />
      {canTransfer && (
        <div className="bank-history">
          <h2>Interbank transfers</h2>
          <TransactionList
            local
            view={VIEW.transfers}
            rows={app.rows.filter((row) => row.type === "Bank transfer")}
            open={app.open}
            go={app.go}
            exportable={can("Transfers", "Print")}
          />
        </div>
      )}
      {modal?.row && (
        <BankForm
          row={modal.row}
          data={data}
          glAccounts={glAccounts}
          save={save}
          close={close}
          bankUse={kind}
        />
      )}
    </>
  );
}
