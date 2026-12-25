import React from "react";
import { Download, Plus } from "lucide-react";
import { dateKey } from "../../../staticData/data.js";
import { csv } from "../../../documents/csv.js";
import {
  newRow,
  patchRow,
  removeRow,
} from "../../../components/editableRows.js";
import { Pager, usePages } from "../../../components/Pager.jsx";
import { EmptyRow } from "../../../components/Status.jsx";
import { activeRoles, noRoleMessage } from "../userRules.js";
import { AssignedRole } from "./AssignedRole.jsx";

// Roles assigned tab. The user gets the combined rights of every active role.
export function UserRoles({ user, roles, missing, onChange }) {
  const list = user.Roles;
  const { rows, start, pager, last } = usePages(list);
  const assigned = list.map((row) => row.Role);
  const free = roles
    .map((role) => role.Name)
    .filter((name) => !assigned.includes(name));
  // The role list is right for a row whose role was just changed.
  const applicationOf = (row) =>
    roles.find((role) => role.Name === row.Role)?.Application ||
    row.application ||
    "";
  function exportRoles() {
    csv("User-" + (user.Username || "new") + "-roles", [
      ["Role", "Application", "Assigned", "Status", "Revoked"],
      ...list.map((row) => [
        row.Role,
        applicationOf(row),
        row.Assigned || "",
        row.Status,
        row.Revoked || "",
      ]),
    ]);
  }
  return (
    <>
      <div className="grid-toolbar">
        <button
          type="button"
          className="outline"
          disabled={!free.length}
          onClick={() => {
            onChange([
              ...list,
              newRow({ Role: "", Status: "Active", Assigned: dateKey() }),
            ]);
            last();
          }}
        >
          <Plus />
          Add role
        </button>
        <button
          type="button"
          className="outline"
          disabled={!list.length}
          onClick={exportRoles}
        >
          <Download />
          Export CSV
        </button>
        <small>
          {activeRoles(user)} active · a user can hold several roles
        </small>
      </div>
      <div className="scroll grid-wrap">
        <table className="grid">
          <thead>
            <tr>
              <th>Role</th>
              <th>Application</th>
              <th>Assigned</th>
              <th>Status</th>
              <th>
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const index = start + i;
              return (
                <AssignedRole
                  key={index}
                  row={row}
                  number={index + 1}
                  application={applicationOf(row)}
                  free={free}
                  onChange={(patch) => onChange(patchRow(list, index, patch))}
                  onRemove={() => onChange(removeRow(list, index))}
                />
              );
            })}
            {!list.length && (
              <EmptyRow columns={5}>
                No roles yet. Add at least one role.
              </EmptyRow>
            )}
          </tbody>
        </table>
      </div>
      <Pager {...pager} label="user roles" />
      {missing && (
        <p role="alert" className="inline-alert">
          {noRoleMessage}
        </p>
      )}
    </>
  );
}
