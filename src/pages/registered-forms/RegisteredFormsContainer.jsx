import React, { useState } from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { useRecordForm } from "../../app/hooks/useRecordForm.js";
import {
  createForm,
  createdId,
  listFormsOf,
  updateForm,
} from "../../services/deltaApi.js";
import { AddButton } from "../../components/AddButton.jsx";
import { PageHeading } from "../../components/PageHeading.jsx";
import { TabPanel, Tabs } from "../../components/Tabs.jsx";
import { RegisteredForm } from "./components/RegisteredForm.jsx";
import { RegisterTable } from "./components/RegisterTable.jsx";

const form = "Registered forms";
// `type` is the `formType` of the rows on a tab, and of a new one.
const tabs = [
  { id: "forms", type: "Form", label: "Forms" },
  { id: "reports", type: "Report", label: "Reports" },
];

// Save on the server and return the record with its id.
async function saveRemote(record, id, userId) {
  if (id) {
    await updateForm({ ...record, id }, userId);
    return { ...record, id };
  }
  const created = createdId(await createForm(record, userId));
  if (created) return { ...record, id: created };
  // Some responses carry no id. Read it back from the list.
  const match = (await listFormsOf(record.Type)).find(
    (row) => row.Name === record.Name,
  );
  return { ...record, id: match?.id };
}

export function RegisteredFormsContainer() {
  const app = useApp();
  const { api, title, can, catalogs, modal, close } = app;
  const data = usePageData(form);
  const recordForm = useRecordForm(form);
  const [tab, setTab] = useState("forms");
  const { type: openType } = tabs.find(({ id }) => id === tab);

  const edit = (row) =>
    recordForm.open(
      form,
      async () => {
        await catalogs.lookups(
          ["Yes no", "Status"],
          ["Application", "Trans type"],
        );
        return row;
      },
      { wide: false },
    );
  async function save(record) {
    const saved = api
      ? await saveRemote(record, modal.row.id, app.userId)
      : record;
    recordForm.store(modal.row, saved, record.Type + " saved");
  }
  return (
    <>
      <PageHeading title={title} />
      <div className="tabs-bar">
        <Tabs label={title} value={tab} onChange={setTab} tabs={tabs} />
        {can(form, "Create") && (
          <AddButton onClick={() => edit({ Type: openType })}>
            {"Register " + openType.toLowerCase()}
          </AddButton>
        )}
      </div>
      {tabs.map(({ id, type }) => (
        <TabPanel key={id} id={id} value={tab}>
          <RegisterTable
            type={type}
            list={(data[form] || []).filter((row) => row.Type === type)}
            data={data}
            exportable={can(form, "Print")}
            busy={app.loading}
            onEdit={can(form, "Edit") ? edit : null}
          />
        </TabPanel>
      ))}
      {modal?.row && (
        <RegisteredForm row={modal.row} data={data} save={save} close={close} />
      )}
    </>
  );
}
