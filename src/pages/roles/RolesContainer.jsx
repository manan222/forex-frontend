import React, { useState } from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { detailsOr, orElse, requireDetails } from "../../app/hooks/optional.js";
import { useRecordForm } from "../../app/hooks/useRecordForm.js";
import { roleNames } from "../../commonFunctions/access.js";
import { getRole, listFormsOf, saveRole } from "../../services/deltaApi.js";
import { reportChoices } from "../../services/mappers/roles.js";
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
  // Reports of RegisterForm/GetAll?formType=Report, or null when it has none: the
  // form then offers those among the registered forms.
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

  // The registered forms and reports that the form offers.
  async function loadForms() {
    if (!api) return;
    const [forms, listed] = await Promise.all(
      ["Form", "Report"].map((type) => orElse(listFormsOf(type), null)),
    );
    app.patch((current) => {
      const known = (type) =>
        (current["Registered forms"] || []).filter((row) => row.Type === type);
      return {
        "Registered forms": [
          ...(forms || known("Form")),
          ...(listed || known("Report")),
        ],
      };
    });
    setReports(listed?.length ? reportChoices(listed) : null);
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
      await Promise.all([
        loadForms(),
        app.catalogs.lookups([], ["Application"]),
      ]);
      return {};
    });
  const open = (role) =>
    form.open("Role · " + role.Name, async () => {
      if (!api || !role.id) {
        await app.catalogs.lookups([], ["Application"]);
        return role;
      }
      const [remote] = await Promise.all([
        // The list has only the counts of a role's forms and reports.
        detailsOr(getRole(role.id), role, !!role.detailed),
        // A role that is only viewed has no dropdowns to fill.
        !role.locked && can("Roles", "Edit") && loadForms(),
        !role.locked &&
          can("Roles", "Edit") &&
          app.catalogs.lookups([], ["Application"]),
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
