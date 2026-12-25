import React from "react";
import { roleNames } from "../../../commonFunctions/access.js";
import { isActive } from "../../../components/editableRows.js";
import { RecordTable, column } from "../../../components/RecordTable.jsx";

// Forms and reports of a role are known only after its details were read.
const activeCount = (key) => (role) => {
  const rows = role[key] || [];
  return role.detailed || rows.length
    ? rows.filter(isActive).length + " active"
    : "—";
};

export function RoleList({ roles, users, busy, canEdit, onOpen }) {
  return (
    <RecordTable
      rows={roles}
      columns={[
        column("Name"),
        column("Application"),
        column("Description"),
        { label: "Forms", render: activeCount("Forms") },
        { label: "Reports", render: activeCount("Reports") },
        {
          label: "Users",
          render: (role) =>
            users.length
              ? users.filter((user) => roleNames(user).includes(role.Name))
                  .length
              : "—",
        },
      ]}
      noun="roles"
      busy={busy}
      action={(role) => (
        <button type="button" onClick={() => onOpen(role)}>
          {canEdit && !role.locked ? "Edit" : "View"}
        </button>
      )}
    />
  );
}
