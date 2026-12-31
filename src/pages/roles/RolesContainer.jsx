import React, { useState } from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { detailsOr, orElse, requireDetails } from "../../app/hooks/optional.js";
import { useRecordForm } from "../../app/hooks/useRecordForm.js";
import { roleNames } from "../../commonFunctions/access.js";
import {
  getRole,
  listForms,
  listUserReports,
  saveRole,
} from "../../services/deltaApi.js";
import { AddButton } from "../../components/AddButton.jsx";
import { PageHeading } from "../../components/PageHeading.jsx";
import { RoleForm } from "./components/RoleForm.jsx";
import { RoleList } from "./components/RoleList.jsx";
import { withRemoved, withTotals } from "./roleRules.js";

export function RolesContainer() {
  const app = useApp();
  const { api, title, can, modal, close } = app;
  const data = usePageData("Roles");
  const form = useRecordForm("Roles");
  const opened = modal?.row;
  // Reports of GenericList/GetUserReports, or null to offer the registered ones.
  const [reports, setReports] = useState(null);
  const roles = api
    ? data.Roles
    : data.Roles.map((role) =>
        withTotals(
          role,
          data.Users.filter((user) => roleNames(user).includes(role.Name))
            .length,
        ),
      );

  // The form offers the registered forms and the reports of the server's list.
  // Without a report in that list the first one could never be given to a role.
  async function loadForms() {
    if (!api) return;
    const [forms, listed] = await Promise.all([
      orElse(listForms(), null),
      orElse(listUserReports(), []),
    ]);
    if (forms) app.patch({ "Registered forms": forms });
    setReports(listed.length ? listed : null);
  }
  const withFormId = (row) => ({
    ...row,
    formId:
      row.formId ||
      reports?.find(({ Report }) => Report === row.Report)?.formId ||
      0,
  });
  const create = () =>
    form.open("Add role", async () => {
      await loadForms();
      return {};
    });
  const open = (role) =>
    form.open("Role · " + role.Name, async () => {
      if (!api || !role.id) return role;
      const [remote] = await Promise.all([
        // The list has only the counts of a role's forms and reports.
        detailsOr(getRole(role.id), role, !!role.detailed),
        loadForms(),
      ]);
      return { ...remote, id: remote.id || role.id, locked: role.locked };
    });
  async function save(role) {
    requireDetails(opened);
    const record = { ...role, id: opened.id || role.id };
    let saved = record;
    if (api) {
      const listed = data.Roles.find((row) => row.id === record.id);
      saved = withTotals(
        await saveRole(
          {
            ...record,
            Forms: withRemoved(role.Forms, opened.Forms, "Form"),
            Reports: withRemoved(role.Reports, opened.Reports, "Report").map(
              withFormId,
            ),
          },
          data,
          app.userId,
        ),
        // Saving a role does not change who holds it. A new one has no users.
        (record.id && listed?.totalUsers) || 0,
      );
    }
    form.store(opened, saved, "Role " + role.Name + " saved");
  }
  return (
    <>
      <PageHeading title={title}>
        {can("Roles", "Create") && (
          <AddButton onClick={create}>Add role</AddButton>
        )}
      </PageHeading>
      <RoleList
        roles={roles}
        busy={app.loading}
        canEdit={can("Roles", "Edit")}
        // Saving finds a demo role by the stored row itself, not by this copy.
        onOpen={(role) => open(data.Roles[roles.indexOf(role)])}
      />
      {opened && (
        <RoleForm
          row={opened}
          data={data}
          reports={reports}
          // A user who may create but not edit still fills in a new role.
          readOnly={
            !!opened.locked ||
            !!opened.unread ||
            !can("Roles", opened.Name ? "Edit" : "Create")
          }
          save={save}
          close={close}
        />
      )}
    </>
  );
}
