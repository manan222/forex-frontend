import React, { useState } from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { detailsOr, orElse } from "../../app/hooks/optional.js";
import { useRecordForm } from "../../app/hooks/useRecordForm.js";
import {
  getBank,
  listBanks,
  listGlAccounts,
  saveBank,
} from "../../services/deltaApi.js";
import {
  bankGroupOf,
  bankGroups,
  bankUseFor,
} from "../../commonFunctions/lists.js";
import { AddButton } from "../../components/AddButton.jsx";
import { notifyError } from "../../components/notify.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { StatusFilter } from "../transactions/components/StatusFilter.jsx";
import { demoGlAccounts, nextBankCode } from "./bankRules.js";
import { BankForm } from "./components/BankForm.jsx";
import { BankList } from "./components/BankList.jsx";

const bankTabs = bankGroups;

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

  // The button decides the use, which the form then shows read-only: a bank
  // account is TT and a branch account is Desk.
  const add = (group) =>
    form.open(`Add ${group.toLowerCase()} account`, async () => {
      await choices();
      return { Use: bankUseFor(group) };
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
          "Bank code":
            bank["Bank code"] || nextBankCode(data.Banks, bank.Use),
        };
    // Show the tab the record belongs to, so one added from the other tab or
    // given another use on edit stays in sight.
    setKind(bankGroupOf(saved));
    form.store(opened, saved, "Bank account saved");
  }

  return (
    <>
      <PageHeading title={title} fast>
        {can("Banks", "Create") && (
          <>
            <AddButton onClick={() => add("Bank")}>Add bank account</AddButton>
            <AddButton outline onClick={() => add("Branch")}>
              Add branch account
            </AddButton>
          </>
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
              ...data.Banks.filter((bank) => bankGroupOf(bank) !== next),
              ...remote,
            ]);
          } catch (err) {
            notifyError(err.message);
          }
        }}
      />
      <BankList
        data={data}
        rows={data.Banks.filter((bank) => bankGroupOf(bank) === kind)}
        busy={app.loading}
        onEdit={can("Banks", "Edit") ? edit : null}
      />
      {modal?.row && (
        <BankForm
          row={modal.row}
          data={data}
          glAccounts={glAccounts}
          save={save}
          close={close}
        />
      )}
    </>
  );
}
