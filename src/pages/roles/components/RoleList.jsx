import React from "react";
import { RecordTable, column } from "../../../components/RecordTable.jsx";

const columns = [
  column("Name"),
  column("Application"),
  column("Description"),
  column("totalForms", "Forms"),
  column("totalReports", "Reports"),
  column("totalUsers", "Users"),
];

export function RoleList({ roles, busy, canEdit, onOpen }) {
  return (
    <RecordTable
      rows={roles}
      columns={columns}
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
