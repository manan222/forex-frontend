import React from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { replaceRecord } from "../../app/records.js";
import { getRole, listForms, saveRole } from "../../services/deltaApi.js";
import { AddButton } from "../../components/AddButton.jsx";
import { PageHeading } from "../../components/PageHeading.jsx";
import { RoleForm } from "./components/RoleForm.jsx";
import { RoleList } from "./components/RoleList.jsx";
import { withRemoved } from "./roleRules.js";

export function RolesContainer() {
  const app = useApp();
  const { api, title, can, load, modal, show, close } = app;
  const data = usePageData("Roles");
  const opened = modal?.row;

  // The form offers the registered forms and reports.
  async function loadForms() {
    if (api) app.patch({ "Registered forms": await listForms() });
  }
  async function create() {
    const ready = await load(
      async () => {
        await loadForms();
        return true;
      },
      { title: "Add role", wide: true },
    );
    if (ready) show({ row: {} });
  }
  async function open(role) {
    const row = await load(
      async () => {
        if (!api || !role.id) return role;
        const [remote] = await Promise.all([getRole(role.id), loadForms()]);
        return { ...remote, id: remote.id || role.id, locked: role.locked };
      },
      { title: "Role · " + role.Name, wide: true },
    );
    if (row) show({ row });
  }
  async function save(role) {
    const record = { ...role, id: opened.id || role.id };
    const saved = api
      ? await saveRole(
          {
            ...record,
            Forms: withRemoved(role.Forms, opened.Forms, "Form"),
            Reports: withRemoved(role.Reports, opened.Reports, "Report"),
          },
          data,
          app.userId,
        )
      : record;
    const Roles = replaceRecord(data.Roles, opened, saved);
    if (api) app.setList("Roles", Roles);
    app.update({ Roles }, "Role " + role.Name + " saved");
  }
  return (
    <>
      <PageHeading title={title}>
        {can("Roles", "Create") && (
          <AddButton onClick={create}>Add role</AddButton>
        )}
      </PageHeading>
      <RoleList
        roles={data.Roles}
        // The server list of users has no roles, so it cannot be counted.
        users={api ? [] : data.Users}
        busy={app.loading}
        canEdit={can("Roles", "Edit")}
        onOpen={open}
      />
      {opened && (
        <RoleForm
          row={opened}
          data={data}
          // A user who may create but not edit still fills in a new role.
          readOnly={
            !!opened.locked || !can("Roles", opened.Name ? "Edit" : "Create")
          }
          save={save}
          close={close}
        />
      )}
    </>
  );
}
