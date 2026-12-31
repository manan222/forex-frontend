import { reportNames } from "../../staticData/data.js";
import { apiFormName, uiFormName } from "./forms.js";
import {
  active,
  asApiDateTime,
  asDate,
  asList,
  field,
  isOn,
  unwrapKey,
} from "./shared.js";

const functionRights = [
  ["vw", "View"],
  ["cr", "Create"],
  ["ed", "Edit"],
  ["print", "Print"],
  ["post", "Post"],
  ["cancel", "Cancel"],
  ["approval", "Approve"],
];

export function mapRoleFunction(raw = {}) {
  if (typeof raw === "string")
    raw = { functionName: raw, vw: true, status: true };
  const source =
    field(raw, "functionName", "formName", "Form", "name", "description") || "";
  const Form = uiFormName(source);
  const rightsSource = {
    vw: field(raw, "vw", "view"),
    cr: field(raw, "cr", "create"),
    ed: field(raw, "ed", "edit"),
    print: field(raw, "print"),
    post: field(raw, "post"),
    cancel: field(raw, "cancel"),
    approval: field(raw, "approval", "approve"),
  };
  const flagged = functionRights
    .filter(([key]) => isOn(rightsSource[key]))
    .map(([, right]) => right);
  return {
    id: field(raw, "id"),
    Form,
    Rights: raw.Rights?.length ? raw.Rights : flagged,
    Status: active(field(raw, "status", "Status")),
    formId: Number(field(raw, "formId")) || 0,
    operatingUnit: field(raw, "operatingUnit") || "",
    description: field(raw, "description") || Form,
    functionName: field(raw, "functionName") || apiFormName(Form),
    prompt: field(raw, "prompt", "Prompt") || "",
  };
}

const compactName = (name) =>
  String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

// The registered report name, from a role row or GenericList/GetUserReports.
export function reportNameOf(raw = {}) {
  const named =
    field(
      raw,
      "reportName",
      "Report",
      "functionName",
      "formName",
      "name",
      "prompt",
      "Prompt",
      "reportDisplayName",
      "displayName",
      "Display",
      "description",
    ) || "";
  return (
    reportNames.find((item) => compactName(item) === compactName(named)) ||
    named
  );
}

export function mapRoleReport(raw = {}) {
  return {
    id: field(raw, "id"),
    Report: reportNameOf(raw),
    Display:
      field(
        raw,
        "reportDisplayName",
        "displayName",
        "Display",
        "prompt",
        "Prompt",
        "description",
      ) || "",
    Application: field(raw, "application", "applicationName") || "",
    Status: active(field(raw, "status", "Status")),
    formId: Number(field(raw, "formId")) || 0,
    operatingUnit: field(raw, "operatingUnit") || "",
  };
}

// Registered reports as choices of the role form.
export const reportChoices = (rows) =>
  rows
    .filter((row) => row.Status === "Active")
    .map((row) => ({
      Report: reportNameOf({ reportName: row.apiName }),
      Display: row.Display,
      formId: Number(row.id) || 0,
    }));

export function roleFunctionsFrom(raw = {}) {
  const header = unwrapKey(raw, "role");
  const rows =
    asList(raw.functions) ||
    asList(raw.Functions) ||
    asList(header.functions) ||
    asList(header.Functions);
  return rows;
}

export function roleReportsFrom(raw = {}) {
  const header = unwrapKey(raw, "role");
  return (
    asList(raw.reports) ||
    asList(raw.Reports) ||
    asList(header.reports) ||
    asList(header.Reports)
  );
}

function uniqueRoleRows(rows, key) {
  const next = [];
  const seen = new Map();
  for (const row of rows) {
    const id = key(row);
    if (!id) continue;
    if (seen.has(id)) next[seen.get(id)] = row;
    else {
      seen.set(id, next.length);
      next.push(row);
    }
  }
  return next;
}

export function mapRole(raw = {}, functions, reports) {
  const header = unwrapKey(raw, "role");
  const fns = functions || roleFunctionsFrom(raw) || [];
  const rpts = reports || roleReportsFrom(raw) || [];
  return {
    id: header.roleId || header.id,
    Name: header.roleName || header.name || "",
    Application: header.application || "",
    Description: header.description || "",
    From: asDate(header.dateFrom),
    Until: asDate(header.dateTo),
    Forms: uniqueRoleRows(
      fns
        .map((row) => (row.Form && row.Rights ? row : mapRoleFunction(row)))
        .filter((row) => row.Form),
      (row) => row.Form,
    ),
    Reports: uniqueRoleRows(
      rpts
        .map((row) => (row.Report ? row : mapRoleReport(row)))
        .filter((row) => row.Report),
      (row) => row.Report,
    ),
    userId: header.userId || header.createdBy || 0,
    // Counted by the server, only in the listing.
    totalForms: header.totalForms ?? 0,
    totalReports: header.totalReports ?? 0,
    totalUsers: header.totalUsers ?? 0,
  };
}

function registeredForm(data, Type, Name) {
  return (data?.["Registered forms"] || []).find(
    (row) => row.Type === Type && row.Name === Name,
  );
}

export function roleFunctionPayload(row, data) {
  const form = registeredForm(data, "Form", row.Form);
  const rights = row.Rights || [];
  return {
    id: row.id || 0,
    operatingUnit: row.operatingUnit || "DF",
    functionName: row.functionName || apiFormName(row.Form),
    formId: row.formId || form?.id || 0,
    description: row.description || form?.Prompt || row.Form,
    vw: rights.includes("View"),
    cr: rights.includes("Create"),
    ed: rights.includes("Edit"),
    post: rights.includes("Post"),
    print: rights.includes("Print"),
    cancel: rights.includes("Cancel"),
    approval: rights.includes("Approve"),
    status: row.Status !== "Inactive",
  };
}

export function roleReportPayload(row, data) {
  const form = registeredForm(data, "Report", row.Report);
  return {
    id: row.id || 0,
    formId: row.formId || form?.id || 0,
    operatingUnit: row.operatingUnit || "DF",
    reportName: row.Report,
    displayName: row.Display || "",
    status: row.Status !== "Inactive",
  };
}

export function rolePayload(role, data, userId) {
  return {
    roleId: role.id || 0,
    roleName: role.Name,
    description: role.Description || "",
    application: role.Application,
    dateFrom:
      asApiDateTime(role.From) || asApiDateTime(new Date().toISOString()),
    dateTo: asApiDateTime(role.Until),
    userId: userId || role.userId || 0,
    functions: (role.Forms || [])
      .filter((row) => row.Form)
      .map((row) => roleFunctionPayload(row, data)),
    reports: (role.Reports || [])
      .filter((row) => row.Report)
      .map((row) => roleReportPayload(row, data)),
  };
}

export function createRolePayload(role, data, userId) {
  const body = rolePayload({ ...role, id: 0 }, data, userId);
  return {
    ...body,
    roleId: 0,
    functions: body.functions.map((row) => ({ ...row, id: 0 })),
    reports: body.reports.map((row) => ({ ...row, id: 0 })),
  };
}

export function updateRolePayload(role, data, userId) {
  const id = role.id || 0;
  return { ...rolePayload({ ...role, id }, data, userId), roleId: id };
}

export function mergeRoles(local, remote) {
  const next = [];
  const seen = new Set();
  for (const role of remote) {
    const match = local.find(
      (row) =>
        (role.id && row.id === role.id) ||
        row.Name?.toLowerCase() === role.Name.toLowerCase(),
    );
    next.push({
      ...match,
      ...role,
      Forms: role.Forms?.length ? role.Forms : match?.Forms || [],
      Reports: role.Reports?.length ? role.Reports : match?.Reports || [],
      detailed: role.detailed || match?.detailed,
      locked: match?.locked,
    });
    seen.add(role.Name.toLowerCase());
  }
  for (const role of local)
    if (!seen.has(role.Name.toLowerCase())) next.push(role);
  return next;
}
