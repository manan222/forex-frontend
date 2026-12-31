import React from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { detailsOr } from "../../app/hooks/optional.js";
import { useRecordForm } from "../../app/hooks/useRecordForm.js";
import { replaceRecord } from "../../app/records.js";
import {
  getCompanyBeneficiary,
  saveBeneficiary,
} from "../../services/deltaApi.js";
import { AddButton } from "../../components/AddButton.jsx";
import { Modal } from "../../components/Modal.jsx";
import { PageHeading } from "../../components/PageHeading.jsx";
import { RecordTable, column } from "../../components/RecordTable.jsx";
import { BeneficiaryForm } from "./components/BeneficiaryForm.jsx";

const columns = [
  column("Name", "Beneficiary name"),
  column("Bank"),
  {
    label: "Account Number/IBAN",
    render: (row) => row["Account number"] || row.IBAN || "—",
  },
  column("Company"),
  column("Country"),
];

export function BeneficiariesContainer() {
  const app = useApp();
  const { api, title, can, modal, show, close } = app;
  const data = usePageData("Companies");
  const form = useRecordForm("Beneficiaries");
  const opened = modal?.row;
  const editing = !!(opened?.id || opened?.Name);

  const edit = (beneficiary) =>
    form.open("Edit beneficiary", async () => {
      if (!api || !beneficiary.id) return beneficiary;
      const remote = await detailsOr(
        getCompanyBeneficiary(beneficiary.id, beneficiary.Company),
        beneficiary,
      );
      return {
        ...beneficiary,
        ...remote,
        id: remote.id || beneficiary.id,
        Company: beneficiary.Company || remote.Company,
        companyId: remote.companyId || beneficiary.companyId,
      };
    });
  async function save(values) {
    if (!editing) return app.addBeneficiary(values);
    const id = opened.id || values.id;
    const saved = api
      ? await saveBeneficiary(
          {
            ...values,
            id,
            beneficiaryId: id,
            companyId: opened.companyId || values.companyId,
          },
          data,
          app.userId,
        )
      : values;
    app.update(
      (current) => ({
        Beneficiaries: replaceRecord(current.Beneficiaries, opened, saved),
      }),
      "Beneficiary updated",
    );
  }
  return (
    <>
      <PageHeading title={title}>
        {can("Beneficiaries", "Create") && (
          <AddButton onClick={() => show({ row: {} })}>
            Add beneficiary
          </AddButton>
        )}
      </PageHeading>
      <RecordTable
        rows={data.Beneficiaries}
        columns={columns}
        noun="beneficiaries"
        busy={app.loading}
        action={(row) =>
          can("Beneficiaries", "Edit") && (
            <button type="button" onClick={() => edit(row)}>
              Edit
            </button>
          )
        }
      />
      {opened && (
        <Modal
          wide
          title={editing ? "Edit beneficiary" : "Add beneficiary"}
          close={close}
        >
          <BeneficiaryForm
            data={data}
            record={editing ? opened : undefined}
            save={save}
          />
        </Modal>
      )}
    </>
  );
}
