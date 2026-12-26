import React from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { useRecordForm } from "../../app/hooks/useRecordForm.js";
import {
  createForm,
  createdId,
  listForms,
  updateForm,
} from "../../services/deltaApi.js";
import { AddButton } from "../../components/AddButton.jsx";
import { PageHeading } from "../../components/PageHeading.jsx";
import { RegisteredForm } from "./components/RegisteredForm.jsx";
import { RegisterTable } from "./components/RegisterTable.jsx";

const form = "Registered forms";

// Save on the server and return the record with its id.
async function saveRemote(record, id, userId) {
  if (id) {
    await updateForm({ ...record, id }, userId);
    return { ...record, id };
  }
  const created = createdId(await createForm(record, userId));
  if (created) return { ...record, id: created };
  // Some responses carry no id. Read it back from the list.
  const match = (await listForms()).find(
    (row) => row.Type === record.Type && row.Name === record.Name,
  );
  return { ...record, id: match?.id };
}

export function RegisteredFormsContainer() {
  const app = useApp();
  const { api, title, can, catalogs, modal, close } = app;
  const data = usePageData(form);
  const recordForm = useRecordForm(form);

  const edit = (row) =>
    recordForm.open(
      form,
      async () => {
        await catalogs.lookups(["Form type", "Yes no", "Status"]);
        return row;
      },
      { wide: false },
    );
  async function save(record) {
    const saved = api
      ? await saveRemote(record, modal.row.id, app.userId)
      : record;
    recordForm.store(modal.row, saved, "Form saved");
  }
  return (
    <>
      <PageHeading title={title}>
        {can(form, "Create") && (
          <AddButton onClick={() => edit({})}>
            Register form or report
          </AddButton>
        )}
      </PageHeading>
      <RegisterTable
        list={data[form] || []}
        exportable={can(form, "Print")}
        busy={app.loading}
        onEdit={can(form, "Edit") ? edit : null}
      />
      {modal?.row && (
        <RegisteredForm row={modal.row} data={data} save={save} close={close} />
      )}
    </>
  );
}
