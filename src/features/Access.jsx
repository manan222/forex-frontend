import React, { useEffect, useRef, useState } from "react";
import { Plus, Download, X, RotateCcw, Ban } from "lucide-react";
import { applications, rights, dateKey, day } from "../demo/data.js";
import { available, roleProblem } from "../domain/access.js";
import { lov } from "../domain/lists.js";
import { setPassword } from "../services/auth.js";
import { csv } from "../documents/csv.js";
import { toastOnFail, toastOnNote } from "../components/notify.js";
import {
  Modal,
  Field,
  Tabs,
  TabPanel,
  revealInvalid,
  status,
  Pager,
  usePages,
} from "../components/Form.jsx";

const strip = (list) => list.map(({ _new, ...x }) => x);
const isOn = (x) => x.Status !== "Inactive";

// Role: header, then a Forms tab (rights per registered form) and a Reports
// tab (registered reports with the name users see).
export function RoleEditor({ row, data, save, close, readOnly }) {
  const editing = !!row.Name;
  const [v, set] = useState(() =>
    editing
      ? structuredClone({
          ...row,
          Forms: row.Forms || [],
          Reports: row.Reports || [],
        })
      : {
          Name: "",
          Application: "",
          Description: "",
          From: dateKey(),
          Until: "",
          Forms: [],
          Reports: [],
        },
  );
  const [tab, select] = useState("forms"),
    [err, setError] = useState(""),
    error = toastOnFail(setError),
    [note, setNote] = useState(""),
    tell = toastOnNote(setNote);
  const change = (k, x) => {
    error("");
    set((o) => ({ ...o, [k]: x }));
  };
  const forms = [
      ...new Set([
        ...(v.Application ? available(data, "Form", v.Application) : []),
        ...v.Forms.map((row) => row.Form).filter(Boolean),
      ]),
    ],
    reports = [
      ...new Set([
        ...(v.Application ? available(data, "Report", v.Application) : []),
        ...v.Reports.map((row) => row.Report).filter(Boolean),
      ]),
    ];
  const freeForms = forms.filter((f) => !v.Forms.some((x) => x.Form === f)),
    freeReports = reports.filter((r) => !v.Reports.some((x) => x.Report === r));
  const { rows: formPage, pager: formPager } = usePages(v.Forms);
  const formStart = (formPager.page - 1) * formPager.size;
  const { rows: reportPage, pager: reportPager } = usePages(v.Reports);
  const reportStart = (reportPager.page - 1) * reportPager.size;
  function application(app) {
    const keepForms = available(data, "Form", app),
      keepReports = available(data, "Report", app);
    const Forms = v.Forms.filter((f) => !f.Form || keepForms.includes(f.Form)),
      Reports = v.Reports.filter(
        (r) => !r.Report || keepReports.includes(r.Report),
      );
    const dropped =
      v.Forms.length - Forms.length + v.Reports.length - Reports.length;
    tell(
      dropped
        ? dropped +
            " row" +
            (dropped > 1 ? "s" : "") +
            " not registered under " +
            app +
            " removed."
        : "",
    );
    error("");
    set({ ...v, Application: app, Forms, Reports });
  }
  const formRow = (i, patch) =>
    change(
      "Forms",
      v.Forms.map((f, j) => (j === i ? { ...f, ...patch } : f)),
    );
  function toggle(i, right, on) {
    const given = v.Forms[i].Rights || [];
    // Any right implies View; removing View removes every right.
    const next =
      right === "View" && !on
        ? []
        : on
          ? [...new Set([...given, right, "View"])]
          : given.filter((r) => r !== right);
    formRow(i, { Rights: rights.filter((r) => next.includes(r)) });
  }
  const reportRow = (i, patch) =>
    change(
      "Reports",
      v.Reports.map((r, j) => (j === i ? { ...r, ...patch } : r)),
    );
  function submit(e) {
    e.preventDefault();
    const next = { ...v, Forms: strip(v.Forms), Reports: strip(v.Reports) };
    const problem = roleProblem(next, data, editing ? row : null);
    if (problem) {
      if (/report/i.test(problem) && !/Forms tab/.test(problem))
        select("reports");
      else if (/form/i.test(problem)) select("forms");
      return error(problem);
    }
    Promise.resolve(save(next)).catch((err) => error(err.message));
  }
  const activeForms = v.Forms.filter(isOn).length,
    activeReports = v.Reports.filter(isOn).length;
  return (
    <Modal
      wide
      title={
        readOnly ? v.Name : editing ? "Edit role · " + row.Name : "Add role"
      }
      close={close}
    >
      <form onSubmit={submit} className="access-form">
        <fieldset disabled={readOnly} className="plain">
          <div className="fields three">
            <Field
              label="Role name"
              value={v.Name}
              disabled={editing}
              onChange={(x) => change("Name", x)}
            />
            <Field
              label="Application"
              options={applications}
              value={v.Application}
              onChange={application}
            />
            <Field
              label="Description"
              optional
              value={v.Description}
              onChange={(x) => change("Description", x)}
            />
            <Field
              label="Date from"
              type="date"
              value={v.From}
              onChange={(x) => change("From", x)}
            />
            <Field
              label="Date to"
              type="date"
              optional
              min={v.From || undefined}
              value={v.Until}
              onChange={(x) => change("Until", x)}
            />
          </div>
          {note && (
            <p className="hint" role="status">
              {note}
            </p>
          )}
          <Tabs
            label="Role access"
            value={tab}
            onChange={select}
            tabs={[
              { id: "forms", label: "Forms", count: activeForms },
              { id: "reports", label: "Reports", count: activeReports },
            ]}
          />
          <TabPanel id="forms" value={tab}>
            <div className="grid-toolbar">
              {!readOnly && (
                <>
                  <button
                    type="button"
                    className="outline"
                    disabled={!freeForms.length}
                    onClick={() =>
                      change("Forms", [
                        ...v.Forms,
                        {
                          Form: "",
                          Rights: ["View"],
                          Status: "Active",
                          _new: true,
                        },
                      ])
                    }
                  >
                    <Plus />
                    Add form
                  </button>
                  <button
                    type="button"
                    className="outline"
                    disabled={!freeForms.length}
                    onClick={() =>
                      change("Forms", [
                        ...v.Forms.filter((f) => f.Form),
                        ...freeForms.map((Form) => ({
                          Form,
                          Rights: ["View"],
                          Status: "Active",
                          _new: true,
                        })),
                      ])
                    }
                  >
                    Add all forms
                  </button>
                </>
              )}
              <button
                type="button"
                className="outline"
                disabled={!v.Forms.length}
                onClick={() =>
                  csv("Role-" + (v.Name || "new") + "-forms", [
                    ["Form", ...rights, "Status"],
                    ...v.Forms.map((f) => [
                      f.Form,
                      ...rights.map((r) =>
                        f.Rights?.includes(r) ? "Yes" : "No",
                      ),
                      isOn(f) ? "Active" : "Inactive",
                    ]),
                  ])
                }
              >
                <Download />
                Export CSV
              </button>
              <small>
                {v.Application
                  ? activeForms + " active of " + v.Forms.length
                  : "Select an application to list its registered forms"}
              </small>
            </div>
            <div className="scroll grid-wrap">
              <table className="grid">
                <thead>
                  <tr>
                    <th>Form</th>
                    {rights.map((r) => (
                      <th key={r} className="c">
                        {r}
                      </th>
                    ))}
                    <th className="c">All</th>
                    <th>Status</th>
                    <th>
                      <span className="visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {formPage.map((f, j) => {
                    const i = formStart + j;
                    const name = f.Form || "Form " + (i + 1);
                    const all = rights.every((r) => f.Rights?.includes(r));
                    return (
                      <tr key={i} className={isOn(f) ? "" : "off"}>
                        <td>
                          {f._new ? (
                            <select
                              aria-label={"Form for row " + (i + 1)}
                              required
                              value={f.Form}
                              onChange={(e) =>
                                formRow(i, { Form: e.target.value })
                              }
                            >
                              <option value="" disabled>
                                Select form…
                              </option>
                              {[f.Form, ...freeForms]
                                .filter(Boolean)
                                .map((x) => (
                                  <option key={x}>{x}</option>
                                ))}
                            </select>
                          ) : (
                            <b>{f.Form}</b>
                          )}
                        </td>
                        {rights.map((r) => (
                          <td key={r} className="c">
                            <input
                              type="checkbox"
                              aria-label={name + " " + r}
                              checked={!!f.Rights?.includes(r)}
                              onChange={(e) => toggle(i, r, e.target.checked)}
                            />
                          </td>
                        ))}
                        <td className="c">
                          <input
                            type="checkbox"
                            aria-label={name + " all rights"}
                            checked={all}
                            onChange={(e) =>
                              formRow(i, {
                                Rights: e.target.checked ? [...rights] : [],
                              })
                            }
                          />
                        </td>
                        <td>
                          <label className="check status-check">
                            <input
                              type="checkbox"
                              checked={isOn(f)}
                              onChange={(e) =>
                                formRow(i, {
                                  Status: e.target.checked
                                    ? "Active"
                                    : "Inactive",
                                })
                              }
                            />
                            {isOn(f) ? "Active" : "Inactive"}
                          </label>
                        </td>
                        <td>
                          {f._new && !readOnly && (
                            <button
                              type="button"
                              className="icon-button"
                              aria-label={"Remove " + name}
                              onClick={() =>
                                change(
                                  "Forms",
                                  v.Forms.filter((_, j) => j !== i),
                                )
                              }
                            >
                              <X />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {!v.Forms.length && (
                    <tr>
                      <td colSpan={rights.length + 4} className="empty">
                        No forms yet. Add the registered forms this role can
                        open.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pager {...formPager} label="role forms" />
            <p className="hint small">
              Ticking any right also grants View. Set a row inactive to withdraw
              it and keep its history.
            </p>
          </TabPanel>
          <TabPanel id="reports" value={tab}>
            <div className="grid-toolbar">
              {!readOnly && (
                <>
                  <button
                    type="button"
                    className="outline"
                    disabled={!freeReports.length}
                    onClick={() =>
                      change("Reports", [
                        ...v.Reports,
                        {
                          Report: "",
                          Display: "",
                          Status: "Active",
                          _new: true,
                        },
                      ])
                    }
                  >
                    <Plus />
                    Add report
                  </button>
                  <button
                    type="button"
                    className="outline"
                    disabled={!freeReports.length}
                    onClick={() =>
                      change("Reports", [
                        ...v.Reports.filter((r) => r.Report),
                        ...freeReports.map((Report) => ({
                          Report,
                          Display: "",
                          Status: "Active",
                          _new: true,
                        })),
                      ])
                    }
                  >
                    Add all reports
                  </button>
                </>
              )}
              <button
                type="button"
                className="outline"
                disabled={!v.Reports.length}
                onClick={() =>
                  csv("Role-" + (v.Name || "new") + "-reports", [
                    ["Report", "Display name", "Status"],
                    ...v.Reports.map((r) => [
                      r.Report,
                      r.Display || r.Report,
                      isOn(r) ? "Active" : "Inactive",
                    ]),
                  ])
                }
              >
                <Download />
                Export CSV
              </button>
              <small>
                {v.Application
                  ? reports.length
                    ? activeReports + " active of " + v.Reports.length
                    : "No reports are registered under " + v.Application
                  : "Select an application to list its registered reports"}
              </small>
            </div>
            <div className="scroll grid-wrap">
              <table className="grid">
                <thead>
                  <tr>
                    <th>Report</th>
                    <th>Display name</th>
                    <th>Status</th>
                    <th>
                      <span className="visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {reportPage.map((r, j) => {
                    const i = reportStart + j;
                    const name = r.Report || "Report " + (i + 1);
                    return (
                      <tr key={i} className={isOn(r) ? "" : "off"}>
                        <td>
                          {r._new ? (
                            <select
                              aria-label={"Report for row " + (i + 1)}
                              required
                              value={r.Report}
                              onChange={(e) =>
                                reportRow(i, { Report: e.target.value })
                              }
                            >
                              <option value="" disabled>
                                Select report…
                              </option>
                              {[r.Report, ...freeReports]
                                .filter(Boolean)
                                .map((x) => (
                                  <option key={x}>{x}</option>
                                ))}
                            </select>
                          ) : (
                            <b>{r.Report}</b>
                          )}
                        </td>
                        <td>
                          <input
                            aria-label={name + " display name"}
                            placeholder={r.Report || "Same as report"}
                            maxLength={60}
                            value={r.Display}
                            onChange={(e) =>
                              reportRow(i, { Display: e.target.value })
                            }
                          />
                        </td>
                        <td>
                          <label className="check status-check">
                            <input
                              type="checkbox"
                              checked={isOn(r)}
                              onChange={(e) =>
                                reportRow(i, {
                                  Status: e.target.checked
                                    ? "Active"
                                    : "Inactive",
                                })
                              }
                            />
                            {isOn(r) ? "Active" : "Inactive"}
                          </label>
                        </td>
                        <td>
                          {r._new && !readOnly && (
                            <button
                              type="button"
                              className="icon-button"
                              aria-label={"Remove " + name}
                              onClick={() =>
                                change(
                                  "Reports",
                                  v.Reports.filter((_, j) => j !== i),
                                )
                              }
                            >
                              <X />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {!v.Reports.length && (
                    <tr>
                      <td colSpan={4} className="empty">
                        No reports yet. Users of this role see only the reports
                        listed here.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pager {...reportPager} label="role reports" />
            <p className="hint small">
              Display name is the label users of this role see on the Reports
              page. Leave it blank to use the report name.
            </p>
          </TabPanel>
        </fieldset>
        {err && <p role="alert">{err}</p>}
        <footer>
          <button type="button" onClick={close}>
            {readOnly ? "Close" : "Cancel"}
          </button>
          {!readOnly && (
            <button
              className="primary"
              onClick={(e) => revealInvalid(e, select)}
            >
              Save role
            </button>
          )}
        </footer>
      </form>
    </Modal>
  );
}

// User: account and login settings, then User information and Roles assigned.
export function UserEditor({ row, data, save, close }) {
  const editing = !!row.Username;
  const [v, set] = useState(() =>
    editing
      ? {
          Dashboard: true,
          ...row,
          Roles: (row.Roles || []).map((r) =>
            typeof r === "string" ? { Role: r, Status: "Active" } : { ...r },
          ),
        }
      : {
          Status: "Active",
          From: dateKey(),
          Until: "",
          Dashboard: true,
          RestrictLogin: false,
          Roles: [],
        },
  );
  const [tab, select] = useState("info"),
    [err, setError] = useState(""),
    error = toastOnFail(setError);
  const confirmRef = useRef();
  const change = (k, x) => {
    if (k !== "Roles" || err !== "Assign at least one active role.") error("");
    set((o) => ({ ...o, [k]: x }));
  };
  useEffect(() => {
    confirmRef.current?.setCustomValidity(
      v.Password && v.Confirm !== v.Password ? "Passwords do not match" : "",
    );
  }, [v.Password, v.Confirm]);
  const assigned = v.Roles.map((r) => r.Role),
    free = data.Roles.map((r) => r.Name).filter((n) => !assigned.includes(n)),
    active = v.Roles.filter((r) => r.Status !== "Revoked" && r.Role).length;
  const { rows: rolePage, pager: rolePager } = usePages(v.Roles);
  const roleStart = (rolePager.page - 1) * rolePager.size;
  const roleRow = (i, patch) =>
    change(
      "Roles",
      v.Roles.map((r, j) => (j === i ? { ...r, ...patch } : r)),
    );
  const missing = err === "Assign at least one active role.";
  function submit(e) {
    e.preventDefault();
    const name = v.Username.trim();
    if (
      data.Users.some((u) => {
        if (u === row) return false;
        if (row.id && u.id === row.id) return false;
        if (
          editing &&
          row.Username &&
          u.Username?.toLowerCase() === row.Username.toLowerCase()
        )
          return false;
        return u.Username.toLowerCase() === name.toLowerCase();
      })
    )
      return error("Username must be unique.");
    if (v.Until && v.From > v.Until)
      return error("Date to must be on or after date from.");
    if (!active) {
      select("roles");
      return error("Assign at least one active role.");
    }
    const { Password = "", Confirm, ...user } = v;
    const next = { ...user, Username: name, Roles: strip(user.Roles) };
    if (!next.RestrictLogin) {
      delete next.StartTime;
      delete next.EndTime;
    }
    Promise.resolve(
      save(Password ? { ...next, Password, ...setPassword(Password) } : next),
    ).catch((err) => error(err.message));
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
            <Field
              label="Username"
              value={v.Username}
              disabled={editing}
              autoComplete="off"
              onChange={(x) => change("Username", x)}
            />
            <Field
              label="Status"
              options={lov(data, "Status", row.Status)}
              value={v.Status}
              onChange={(x) => change("Status", x)}
            />
            <label className="check inline-check">
              <input
                type="checkbox"
                checked={v.Dashboard !== false}
                onChange={(e) => change("Dashboard", e.target.checked)}
              />
              Show dashboard
            </label>
            <Field
              label={editing ? "New password" : "Password"}
              type="password"
              optional={editing}
              minLength={8}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={v.Password}
              onChange={(x) => change("Password", x)}
            />
            <label>
              <span className="label-text">
                Confirm password
                {(!editing || v.Password) && (
                  <span className="req" aria-hidden="true" />
                )}
              </span>
              <input
                ref={confirmRef}
                type="password"
                autoComplete="new-password"
                required={!editing || !!v.Password}
                value={v.Confirm || ""}
                onChange={(e) => change("Confirm", e.target.value)}
              />
            </label>
            <span className="spacer" />
            <Field
              label="From"
              type="date"
              value={v.From}
              onChange={(x) => change("From", x)}
            />
            <Field
              label="Until"
              type="date"
              optional
              min={v.From || undefined}
              value={v.Until}
              onChange={(x) => change("Until", x)}
            />
          </div>
          <fieldset className="login-timing">
            <legend>Login timing</legend>
            <label className="check">
              <input
                type="checkbox"
                checked={!!v.RestrictLogin}
                onChange={(e) => change("RestrictLogin", e.target.checked)}
              />
              Restrict login hours
            </label>
            <div className="fields">
              <Field
                label="Start time"
                type="time"
                optional={!v.RestrictLogin}
                disabled={!v.RestrictLogin}
                value={v.StartTime}
                onChange={(x) => change("StartTime", x)}
              />
              <Field
                label="End time"
                type="time"
                optional={!v.RestrictLogin}
                disabled={!v.RestrictLogin}
                value={v.EndTime}
                onChange={(x) => change("EndTime", x)}
              />
            </div>
            <small>Demo only. The server must enforce login hours.</small>
          </fieldset>
        </div>
        <Tabs
          label="User details"
          value={tab}
          onChange={select}
          tabs={[
            { id: "info", label: "User information" },
            { id: "roles", label: "Roles assigned", count: active },
          ]}
        />
        <TabPanel id="info" value={tab}>
          <div className="fields">
            {[
              ["First name", "text"],
              ["Last name", "text"],
              ["Email", "email"],
              ["Mobile", "tel"],
            ].map(([k, t]) => (
              <Field
                key={k}
                label={k}
                type={t}
                value={v[k]}
                onChange={(x) => change(k, x)}
              />
            ))}
          </div>
        </TabPanel>
        <TabPanel id="roles" value={tab}>
          <div className="grid-toolbar">
            <button
              type="button"
              className="outline"
              disabled={!free.length}
              onClick={() => {
                if (missing) error("");
                change("Roles", [
                  ...v.Roles,
                  {
                    Role: "",
                    Status: "Active",
                    Assigned: dateKey(),
                    _new: true,
                  },
                ]);
              }}
            >
              <Plus />
              Add role
            </button>
            <button
              type="button"
              className="outline"
              disabled={!v.Roles.length}
              onClick={() =>
                csv("User-" + (v.Username || "new") + "-roles", [
                  ["Role", "Application", "Assigned", "Status", "Revoked"],
                  ...v.Roles.map((r) => [
                    r.Role,
                    data.Roles.find((x) => x.Name === r.Role)?.Application ||
                      "",
                    r.Assigned || "",
                    r.Status,
                    r.Revoked || "",
                  ]),
                ])
              }
            >
              <Download />
              Export CSV
            </button>
            <small>{active} active · a user can hold several roles</small>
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
                {rolePage.map((r, j) => {
                  const i = roleStart + j;
                  const role = data.Roles.find((x) => x.Name === r.Role),
                    revoked = r.Status === "Revoked",
                    name = r.Role || "Role " + (i + 1);
                  return (
                    <tr key={i} className={revoked ? "off" : ""}>
                      <td>
                        {r._new ? (
                          <select
                            aria-label={"Role for row " + (i + 1)}
                            required
                            value={r.Role}
                            onChange={(e) =>
                              roleRow(i, { Role: e.target.value })
                            }
                          >
                            <option value="" disabled>
                              Select role…
                            </option>
                            {[r.Role, ...free].filter(Boolean).map((x) => (
                              <option key={x}>{x}</option>
                            ))}
                          </select>
                        ) : (
                          <b>{r.Role}</b>
                        )}
                      </td>
                      <td>{role?.Application || "—"}</td>
                      <td>{r.Assigned ? day(r.Assigned) : "—"}</td>
                      <td>
                        {status(revoked ? "Revoked" : "Active")}
                        {revoked && r.Revoked && (
                          <small className="muted"> {day(r.Revoked)}</small>
                        )}
                      </td>
                      <td>
                        {r._new ? (
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={"Remove " + name}
                            onClick={() =>
                              change(
                                "Roles",
                                v.Roles.filter((_, j) => j !== i),
                              )
                            }
                          >
                            <X />
                          </button>
                        ) : revoked ? (
                          <button
                            type="button"
                            className="outline small"
                            aria-label={"Restore " + name}
                            onClick={() =>
                              roleRow(i, {
                                Status: "Active",
                                Revoked: undefined,
                              })
                            }
                          >
                            <RotateCcw />
                            Restore
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="outline small"
                            aria-label={"Revoke " + name}
                            onClick={() =>
                              roleRow(i, {
                                Status: "Revoked",
                                Revoked: dateKey(),
                              })
                            }
                          >
                            <Ban />
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!v.Roles.length && (
                  <tr>
                    <td colSpan={5} className="empty">
                      No roles yet. Add at least one role.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pager {...rolePager} label="user roles" />
          {missing && (
            <p role="alert" className="inline-alert">
              Assign at least one active role.
            </p>
          )}
        </TabPanel>
        {err && !missing && <p role="alert">{err}</p>}
        <footer>
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary" onClick={(e) => revealInvalid(e, select)}>
            Save user
          </button>
        </footer>
      </form>
    </Modal>
  );
}
