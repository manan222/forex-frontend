import {
  dateKey,
  applications,
  rights,
  reportNames,
  formApplication,
  seed,
  registerEntry,
} from "../staticData/data.js";
import { listNamesOf } from "./lists.js";
import { othersOf } from "./others.js";
import { sameText } from "./text.js";
import { uiFormName } from "../services/mappers.js";

// Demo access rules. A real deployment must repeat every check on the server:
// anyone can edit this browser's storage.

// Active role names on a user. Accepts the older list of plain names.
export const roleNames = (user) =>
  (user?.Roles || [])
    .filter((r) => typeof r === "string" || r.Status !== "Revoked")
    .map((r) => (typeof r === "string" ? r : r.Role));

export const inForce = (record, today = dateKey()) =>
  !!record &&
  (!record.From || record.From <= today) &&
  (!record.Until || record.Until >= today);

export const registered = (data, Type, Name) =>
  (data["Registered forms"] || []).some(
    (x) => x.Type === Type && x.Name === Name && x.Status !== "Inactive",
  );

// Registered, active forms or reports for one application.
export const available = (data, Type, application) =>
  (data["Registered forms"] || [])
    .filter(
      (x) =>
        x.Type === Type &&
        x.Application === application &&
        x.Status !== "Inactive",
    )
    .map((x) => x.Name);

export function userRoles(data, user, today = dateKey()) {
  const names = roleNames(user);
  return data.Roles.filter((r) => names.includes(r.Name) && inForce(r, today));
}

export function loginFunctions(user) {
  return (user?.Roles || [])
    .filter((role) => typeof role !== "string" && role.Status !== "Revoked")
    .flatMap((role) => role.Functions || []);
}

// Sign-in reportsCount. Reports appear in the sidebar only when this is above 0.
export const assignedReportCount = (user) =>
  Number(user?.reportsCount ?? user?.totalReportCount) || 0;

export function permits(data, user, form, right = "View", today = dateKey()) {
  if (!user) return false;
  if (form === "Dashboard" && user.Dashboard === false) return false;
  const assigned = loginFunctions(user);
  if (assigned.length)
    return assigned.some(
      (f) =>
        (uiFormName(f.Form) === form || uiFormName(f.functionName) === form) &&
        f.Status !== "Inactive" &&
        // A form granted without any right opens read-only, never in full.
        (f.Rights?.length ? f.Rights : ["View"]).includes(right),
    );
  if (!registered(data, "Form", form)) return false;
  return userRoles(data, user, today).some((r) =>
    r.Forms?.some(
      (f) =>
        uiFormName(f.Form) === form &&
        f.Status !== "Inactive" &&
        f.Rights?.includes(right),
    ),
  );
}

const sameReport = (row, report) =>
  row?.Report === report && row.Status !== "Inactive";

// The name a user sees for a report, or null when no role grants it.
// `listed` is GenericList/GetUserReports in a server session.
export function reportLabel(data, user, report, today = dateKey(), listed) {
  if (!user) return null;
  if (listed) {
    const granted = listed.find((row) => sameReport(row, report));
    return granted ? granted.Display?.trim() || report : null;
  }
  // A server login carries its own report grants.
  const granted = (user.Roles || [])
    .filter((role) => typeof role !== "string" && role.Status !== "Revoked")
    .flatMap((role) => role.Reports || [])
    .find((x) => sameReport(x, report));
  if (granted) return granted.Display?.trim() || report;
  if (!registered(data, "Report", report)) return null;
  for (const r of userRoles(data, user, today)) {
    const x = r.Reports?.find((x) => sameReport(x, report));
    if (x) return x.Display?.trim() || report;
  }
  return null;
}

// Validation of the role form. Returns a message or "".
export function roleProblem(role, data, original) {
  if (!role.Name?.trim()) return "Enter a role name.";
  if (othersOf(data.Roles, original).some((r) => sameText(r.Name, role.Name)))
    return "Role name must be unique.";
  if (
    !listNamesOf(data, "Application", role.Application, applications).includes(
      role.Application,
    )
  )
    return "Select an application.";
  if (role.From && role.Until && role.From > role.Until)
    return "Date to must be on or after date from.";
  const forms = role.Forms || [],
    reports = role.Reports || [];
  if (forms.some((f) => !f.Form)) return "Select a form on every forms row.";
  if (new Set(forms.map((f) => f.Form)).size < forms.length)
    return "Each form can appear only once.";
  if (reports.some((r) => !r.Report))
    return "Select a report on every reports row.";
  const own = available(data, "Form", role.Application);
  const kept = new Set((original?.Forms || []).map((row) => row.Form));
  const outside = forms.find((f) => !own.includes(f.Form) && !kept.has(f.Form));
  if (outside)
    return outside.Form + " is not registered under " + role.Application + ".";
  const active = forms.filter(
    (f) => f.Status !== "Inactive" && f.Rights?.includes("View"),
  );
  if (!active.length) return "Give at least one active form View access.";
  return "";
}

// Move workspaces saved before applications, form rows and role history.
export function upgradeAccess(data) {
  if (data.accessVersion >= 6) return data;
  if (data.accessVersion >= 2)
    return splitLoans(registerFields(addLists(stripPlaceholders(data))));
  data["Registered forms"] ??= seed["Registered forms"].map((x) => ({ ...x }));
  const renamed = {},
    roles = [];
  for (const old of data.Roles) {
    if (old.Forms) {
      roles.push(old);
      continue;
    }
    const byApp = {};
    for (const [form, given] of Object.entries(old.Permissions || {})) {
      const app = formApplication[form];
      if (!app || !given?.length) continue;
      (byApp[app] ||= []).push({
        Form: form,
        Rights: rights.filter((r) => given.includes(r)),
        Status: "Active",
      });
    }
    const apps = applications.filter((a) => byApp[a]);
    const name = (app) =>
      apps.length < 2
        ? old.Name
        : old.Name === app
          ? app
          : app + " " + old.Name;
    renamed[old.Name] = apps.map(name);
    for (const app of apps)
      roles.push({
        Name: name(app),
        Application: app,
        Description: "Migrated from " + old.Name,
        From: "",
        Until: "",
        ...(old.Name === "Sysadmin" ? { locked: true } : {}),
        Forms: byApp[app],
        Reports: byApp[app].some((f) => f.Form === "Reports")
          ? reportNames.map((Report) => ({
              Report,
              Display: "",
              Status: "Active",
            }))
          : [],
      });
  }
  data.Roles = roles;
  for (const u of data.Users) {
    u.Roles = (u.Roles || []).flatMap((r) =>
      typeof r === "string"
        ? (renamed[r] || [r]).map((Role) => ({
            Role,
            Status: "Active",
            Assigned: u.From || "",
          }))
        : [r],
    );
    u.Dashboard ??= true;
  }
  data.accessVersion = 3;
  return splitLoans(registerFields(addLists(data)));
}
// Version 6: loan receipts left Expenses for their own screen. Roles that
// could use Expenses keep the same rights on Loan receipts.
function splitLoans(data) {
  const form = "Loan receipts";
  if (
    !data["Registered forms"].some((x) => x.Type === "Form" && x.Name === form)
  )
    data["Registered forms"].push(registerEntry("Form", form));
  for (const r of data.Roles) {
    const expenses = r.Forms?.find((f) => f.Form === "Expenses");
    if (expenses && !r.Forms.some((f) => f.Form === form))
      r.Forms.push({ ...expenses, Form: form, Rights: [...expenses.Rights] });
  }
  data.accessVersion = 6;
  return data;
}
// Version 5: the register gained Prompt, Trans type and Linked.
function registerFields(data) {
  data["Registered forms"] = data["Registered forms"].map((x) => ({
    ...registerEntry(x.Type, x.Name),
    ...x,
  }));
  if (data.accessVersion < 5) data.accessVersion = 5;
  return data;
}
// Screens with a fixed menu label, whatever their prompt: one shows the reports,
// the other registers them.
const fixedLabels = {
  Reports: "View Reports",
  "Registered forms": "Manage Forms & Reports",
};
export const screenLabel = (form, label) => fixedLabels[form] || label;
// The label a registered form shows in the menu.
export const prompt = (data, form) =>
  screenLabel(
    form,
    (data["Registered forms"] || [])
      .find((x) => x.Type === "Form" && x.Name === form)
      ?.Prompt?.trim() || form,
  );
// Version 3: Accounting, Restrict and Hold were placeholders; drop them.
function stripPlaceholders(data) {
  if (data.accessVersion < 3)
    for (const r of data.Roles)
      for (const f of r.Forms || [])
        f.Rights = (f.Rights || []).filter((x) => rights.includes(x));
  data.accessVersion = 3;
  return data;
}
// Version 4: register Lists of values and give it to the locked Management admins.
function addLists(data) {
  const form = "Lists of values";
  if (
    !data["Registered forms"].some((x) => x.Type === "Form" && x.Name === form)
  )
    data["Registered forms"].push({
      Type: "Form",
      Name: form,
      Application: formApplication[form],
      Status: "Active",
    });
  for (const r of data.Roles)
    if (
      r.locked &&
      r.Application === formApplication[form] &&
      !r.Forms.some((f) => f.Form === form)
    )
      r.Forms.push({ Form: form, Rights: [...rights], Status: "Active" });
  if (data.accessVersion < 4) data.accessVersion = 4;
  return data;
}
