import React, { useState } from "react";
import { applications } from "../../../staticData/data.js";
import { roleProblem } from "../../../commonFunctions/access.js";
import { listNamesOf } from "../../../commonFunctions/lists.js";
import { isActive, withoutMarks } from "../../../components/editableRows.js";
import { fieldsOf } from "../../../components/Field.jsx";
import { Modal } from "../../../components/Modal.jsx";
import { toastOnNote } from "../../../components/notify.js";
import { TabPanel, Tabs, revealInvalid } from "../../../components/Tabs.jsx";
import { useAttempt } from "../../../components/useAttempt.js";
import {
  changeApplication,
  initialRole,
  isChosen,
  repeatedReport,
  unusedNames,
} from "../roleRules.js";
import { RoleForms } from "./RoleForms.jsx";
import { RoleReports } from "./RoleReports.jsx";

// The tab a validation message is about, or null for the header fields.
function tabOf(problem) {
  if (/report/i.test(problem)) return "reports";
  return /form/i.test(problem) ? "forms" : null;
}

// `reports` are the reports the server lists, or null to offer the registered ones.
export function RoleForm({ row, data, reports, save, close, readOnly }) {
  const editing = !!row.Name;
  const [v, set] = useState(() => initialRole(row)),
    [tab, setTab] = useState("forms"),
    [note, setNote] = useState(""),
    tell = toastOnNote(setNote);
  const { error, warn, busy, attempt } = useAttempt();
  function change(key, value) {
    warn("");
    set((role) => ({ ...role, [key]: value }));
  }
  function chooseApplication(application) {
    const { role, dropped } = changeApplication(
      data,
      v,
      application,
      !!reports,
    );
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
  const field = fieldsOf(v, change);
  function submit(e) {
    e.preventDefault();
    if (readOnly) return;
    const role = {
      ...v,
      Forms: withoutMarks(v.Forms),
      Reports: withoutMarks(v.Reports),
    };
    const problem =
      roleProblem(role, data, editing ? row : null) ||
      repeatedReport(role.Reports, reports);
    if (problem) {
      setTab(tabOf(problem) || tab);
      return warn(problem);
    }
    attempt(() => save(role));
  }
  const title = editing ? "Edit role · " + row.Name : "Add role";
  return (
    <Modal wide title={readOnly ? v.Name : title} close={close}>
      <form onSubmit={submit} className="access-form">
        <fieldset disabled={readOnly} className="plain">
          <div className="fields three">
            {field("Name", "Role name", { disabled: editing })}
            {field("Application", "Application", {
              options: listNamesOf(
                data,
                "Application",
                v.Application,
                applications,
              ),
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
              nameOf={(Report, formId) =>
                reports?.find((choice) =>
                  isChosen(choice, { Report, formId }, "Report"),
                )?.Display || Report
              }
              free={unusedNames(data, v, "Report", reports)}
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
