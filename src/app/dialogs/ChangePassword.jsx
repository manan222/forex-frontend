import React, { useState } from "react";
import { fieldsOf } from "../../components/Field.jsx";
import { RecordForm } from "../../components/RecordForm.jsx";
import { changedPassword, passwordRule } from "../../services/auth.js";
import { useApp } from "../AppContext.js";

// Returns a message, or "" when the new password can be used.
function passwordProblem({ current, next, confirm }) {
  if (next === current)
    return "The new password must be different from the current one.";
  if (next !== confirm) return "Passwords do not match.";
  return passwordRule(next);
}

// Opened from the profile, for the signed-in user's own password.
export function ChangePassword() {
  const { api, user, update, close } = useApp();
  const [v, set] = useState({ current: "", next: "", confirm: "" });
  const field = fieldsOf(v, (key, value) =>
    set((old) => ({ ...old, [key]: value })),
  );
  async function save() {
    // The API has no endpoint for this yet. Send the request here once it has.
    if (api)
      throw Error(
        "Your password was not changed: the server does not support this yet. Ask an administrator to set a new one.",
      );
    const changed = changedPassword(user, v.current, v.next);
    update(
      (data) => ({
        Users: data.Users.map((row) =>
          row.Username === user.Username ? { ...row, ...changed } : row,
        ),
      }),
      "Password changed",
    );
  }
  const password = (key, label, autoComplete) =>
    field(key, label, { type: "password", autoComplete });
  return (
    <RecordForm
      title="Change password"
      submitLabel="Change password"
      check={() => passwordProblem(v)}
      save={save}
      close={close}
    >
      {password("current", "Current password", "current-password")}
      {password("next", "New password", "new-password")}
      {password("confirm", "Confirm new password", "new-password")}
    </RecordForm>
  );
}
