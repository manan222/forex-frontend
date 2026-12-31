import React from "react";
import { roleNames } from "../../../commonFunctions/access.js";
import { RecordTable, column } from "../../../components/RecordTable.jsx";
import { status } from "../../../components/Status.jsx";

// The documented demo account. Changing it could lock everyone out of the demo.
const demoAccount = "mustafa";

const columns = [
  column("Username"),
  column("First name"),
  column("Last name"),
  column("Email"),
  { label: "Phone number", render: (user) => user.Mobile || "—" },
  {
    label: "Roles",
    render: (user) => (
      <span className="role-chips">
        {roleNames(user).map((name) => (
          <span key={name}>{name}</span>
        ))}
      </span>
    ),
  },
  { label: "Status", render: (user) => status(user.Status) },
];

// `demo` is a session without the server, where the demo account is read-only.
export function UserList({ users, busy, demo, onEdit }) {
  return (
    <RecordTable
      rows={users}
      columns={columns}
      noun="users"
      busy={busy}
      action={(user) =>
        onEdit &&
        !(demo && user.Username === demoAccount) && (
          <button type="button" onClick={() => onEdit(user)}>
            Edit
          </button>
        )
      }
    />
  );
}
