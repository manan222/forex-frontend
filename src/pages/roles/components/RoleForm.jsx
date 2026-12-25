import React, { useState } from "react";
import { applications } from "../../../staticData/data.js";
import { roleProblem } from "../../../commonFunctions/access.js";
import { isActive, withoutMarks } from "../../../components/editableRows.js";
import { Field } from "../../../components/Field.jsx";
import { Modal } from "../../../components/Modal.jsx";
import { toastOnFail, toastOnNote } from "../../../components/notify.js";
import { TabPanel, Tabs, revealInvalid } from "../../../components/Tabs.jsx";
import { useBusy } from "../../../components/useBusy.js";
import { changeApplication, initialRole, unusedNames } from "../roleRules.js";
import { RoleForms } from "./RoleForms.jsx";
import { RoleReports } from "./RoleReports.jsx";

// The tab a validation message is about, or null for the header fields.
function tabOf(problem) {
  if (/report/i.test(problem) && !/Forms tab/.test(problem)) return "reports";
  return /form/i.test(problem) ? "forms" : null;
}

export function RoleForm({ row, data, save, close, readOnly }) {
  const editing = !!row.Name;
  const [v, set] = useState(() => initialRole(row)),
    [tab, setTab] = useState("forms"),
    [error, setError] = useState(""),
    warn = toastOnFail(setError),
    [note, setNote] = useState(""),
    tell = toastOnNote(setNote),
    [busy, run] = useBusy();
  function change(key, value) {
    warn("");
    set((role) => ({ ...role, [key]: value }));
  }
  function chooseApplication(application) {
    const { role, dropped } = changeApplication(data, v, application);
    warn("");
    set(role);
    tell(
      dropped
        ? dropped +
            (dropped > 1 ? " rows" : " row") +
            " not registered under " +
            application +
            " removed."
        : "",
    );
  }
  const field = (key, label, props) => (
    <Field
      label={label}
      value={v[key]}
      onChange={(value) => change(key, value)}
      {...props}
    />
  );
  function submit(e) {
    e.preventDefault();
    if (readOnly) return;
    const role = {
      ...v,
      Forms: withoutMarks(v.Forms),
      Reports: withoutMarks(v.Reports),
    };
    const problem = roleProblem(role, data, editing ? row : null);
    if (problem) {
      setTab(tabOf(problem) || tab);
      return warn(problem);
    }
    run(async () => {
      try {
        await save(role);
      } catch (err) {
        warn(err.message);
      }
    });
  }
  const title = editing ? "Edit role · " + row.Name : "Add role";
  return (
    <Modal wide title={readOnly ? v.Name : title} close={close}>
      <form onSubmit={submit} className="access-form">
        <fieldset disabled={readOnly} className="plain">
          <div className="fields three">
            {field("Name", "Role name", { disabled: editing })}
            {field("Application", "Application", {
              options: applications,
              onChange: chooseApplication,
            })}
            {field("Description", "Description", { optional: true })}
            {field("From", "Date from", { type: "date" })}
            {field("Until", "Date to", {
              type: "date",
              optional: true,
              min: v.From || undefined,
            })}
          </div>
          {note && (
            <p className="hint" role="status">
              {note}
            </p>
          )}
          <Tabs
            label="Role access"
            value={tab}
            onChange={setTab}
            tabs={[
              {
                id: "forms",
                label: "Forms",
                count: v.Forms.filter(isActive).length,
              },
              {
                id: "reports",
                label: "Reports",
                count: v.Reports.filter(isActive).length,
              },
            ]}
          />
          <TabPanel id="forms" value={tab}>
            <RoleForms
              role={v}
              free={unusedNames(data, v, "Form")}
              readOnly={readOnly}
              onChange={(rows) => change("Forms", rows)}
            />
          </TabPanel>
          <TabPanel id="reports" value={tab}>
            <RoleReports
              role={v}
              free={unusedNames(data, v, "Report")}
              readOnly={readOnly}
              onChange={(rows) => change("Reports", rows)}
            />
          </TabPanel>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy} onClick={close}>
            {readOnly ? "Close" : "Cancel"}
          </button>
          {!readOnly && (
            <button
              className="primary"
              disabled={busy}
              onClick={(e) => revealInvalid(e, setTab)}
            >
              {busy ? "Saving…" : "Save role"}
            </button>
          )}
        </footer>
      </form>
    </Modal>
  );
}
