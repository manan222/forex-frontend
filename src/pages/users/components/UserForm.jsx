import React, { useEffect, useRef, useState } from "react";
import { lov } from "../../../commonFunctions/lists.js";
import { Field } from "../../../components/Field.jsx";
import { Modal } from "../../../components/Modal.jsx";
import { toastOnFail } from "../../../components/notify.js";
import { TabPanel, Tabs, revealInvalid } from "../../../components/Tabs.jsx";
import { useBusy } from "../../../components/useBusy.js";
import {
  activeRoles,
  initialUser,
  noRoleMessage,
  userProblem,
  userRecord,
} from "../userRules.js";
import { LoginTiming } from "./LoginTiming.jsx";
import { UserRoles } from "./UserRoles.jsx";

// Account and login settings, then the user's details and assigned roles.
export function UserForm({ row, data, save, close }) {
  const editing = !!row.Username;
  const [v, set] = useState(() => initialUser(row)),
    [tab, setTab] = useState("info"),
    [error, setError] = useState(""),
    warn = toastOnFail(setError),
    [busy, run] = useBusy();
  const missingRole = error === noRoleMessage; // Shown on the roles tab.
  function change(key, value) {
    // Keep the "assign a role" message until a role is really chosen.
    const next = { ...v, [key]: value };
    if (!missingRole || key !== "Roles" || activeRoles(next)) warn("");
    set((user) => ({ ...user, [key]: value }));
  }
  const field = (key, label, props) => (
    <Field
      label={label}
      value={v[key]}
      onChange={(value) => change(key, value)}
      {...props}
    />
  );
  // Use the browser's own validation for the repeated password.
  const confirmBox = useRef();
  useEffect(() => {
    confirmBox.current?.setCustomValidity(
      v.Password && v.Confirm !== v.Password ? "Passwords do not match" : "",
    );
  }, [v.Password, v.Confirm]);

  function submit(e) {
    e.preventDefault();
    const problem = userProblem(v, row, data.Users);
    if (problem) {
      if (problem === noRoleMessage) setTab("roles");
      return warn(problem);
    }
    run(async () => {
      try {
        await save(userRecord(v));
      } catch (err) {
        warn(err.message);
      }
    });
  }
  return (
    <Modal
      wide
      title={editing ? "Edit user · " + row.Username : "Add user"}
      close={close}
    >
      <form onSubmit={submit} className="access-form">
        <div className="user-head">
          <div className="fields three">
            {field("Username", "Username", {
              disabled: editing,
              autoComplete: "off",
            })}
            {field("Status", "Status", {
              options: lov(data, "Status", row.Status),
            })}
            <label className="check inline-check">
              <input
                type="checkbox"
                checked={v.Dashboard !== false}
                onChange={(e) => change("Dashboard", e.target.checked)}
              />
              Show dashboard
            </label>
            {field("Password", editing ? "New password" : "Password", {
              type: "password",
              optional: editing,
              minLength: 8,
              autoComplete: "new-password",
              placeholder: "At least 8 characters",
            })}
            {field("Confirm", "Confirm password", {
              ref: confirmBox,
              type: "password",
              optional: editing && !v.Password,
              autoComplete: "new-password",
            })}
            <span className="spacer" />
            {field("From", "From", { type: "date" })}
            {field("Until", "Until", {
              type: "date",
              optional: true,
              min: v.From || undefined,
            })}
          </div>
          <LoginTiming
            restricted={!!v.RestrictLogin}
            field={field}
            onRestrict={(on) => change("RestrictLogin", on)}
          />
        </div>
        <Tabs
          label="User details"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "info", label: "User information" },
            { id: "roles", label: "Roles assigned", count: activeRoles(v) },
          ]}
        />
        <TabPanel id="info" value={tab}>
          <div className="fields">
            {field("First name", "First name")}
            {field("Last name", "Last name")}
            {field("Email", "Email", { type: "email" })}
            {field("Mobile", "Mobile", { type: "tel" })}
          </div>
        </TabPanel>
        <TabPanel id="roles" value={tab}>
          <UserRoles
            user={v}
            roles={data.Roles}
            missing={missingRole}
            onChange={(rows) => change("Roles", rows)}
          />
        </TabPanel>
        {error && !missingRole && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button
            className="primary"
            disabled={busy}
            onClick={(e) => revealInvalid(e, setTab)}
          >
            {busy ? "Saving…" : "Save user"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
