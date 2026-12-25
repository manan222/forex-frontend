import React from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { replaceRecord } from "../../app/records.js";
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
  const { api, title, can, load, catalogs, modal, show, close } = app;
  const data = usePageData(form);

  async function edit(row) {
    const ready = await load(
      async () => {
        await catalogs.lookups(["Status"]);
        return true;
      },
      { title: form },
    );
    if (ready) show({ row });
  }
  async function save(record) {
    const saved = api
      ? await saveRemote(record, modal.row.id, app.userId)
      : record;
    const rows = replaceRecord(data[form] || [], modal.row, saved);
    if (api) app.setList(form, rows);
    app.update({ [form]: rows }, "Form saved");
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
