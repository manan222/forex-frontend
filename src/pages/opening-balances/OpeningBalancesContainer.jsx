import React from "react";
import { useApp } from "../../app/AppContext.js";
import { replaceRecord } from "../../app/records.js";
import { AddButton } from "../../components/AddButton.jsx";
import { PageHeading } from "../../components/PageHeading.jsx";
import { RecordTable, column } from "../../components/RecordTable.jsx";
import { OpeningBalanceForm } from "./components/OpeningBalanceForm.jsx";
import { openingRate } from "./openingRate.js";

const form = "Opening balances";
const columns = [
  column("Account"),
  column("Currency"),
  { label: "Units / USD", render: (row) => openingRate(row) || "—" },
  column("Debit"),
  column("Credit"),
];

// Opening balances have no server endpoint: they stay in this browser.
export function OpeningBalancesContainer() {
  const { title, data, can, load, catalogs, modal, show, close, update } =
    useApp();
  async function edit(row) {
    // The account list needs the current chart.
    const ready = await load(
      async () => {
        await catalogs.chart();
        return true;
      },
      { title: form },
    );
    if (ready) show({ row });
  }
  const save = (record) =>
    update((current) => ({
      [form]: replaceRecord(current[form] || [], modal.row, record),
    }));
  return (
    <>
      <PageHeading title={title}>
        {can(form, "Create") && (
          <AddButton onClick={() => edit({})}>Add record</AddButton>
        )}
      </PageHeading>
      <RecordTable
        rows={data[form] || []}
        columns={columns}
        noun="opening balances"
        action={(row) =>
          can(form, "Edit") && (
            <button type="button" onClick={() => edit(row)}>
              Edit
            </button>
          )
        }
      />
      {modal?.row && (
        <OpeningBalanceForm
          row={modal.row}
          data={data}
          save={save}
          close={close}
        />
      )}
    </>
  );
}
