import { applications, formApplication, modules } from "../staticData/data.js";
import { periodKey } from "../commonFunctions/calendar.js";

const pad = (n) => String(n).padStart(2, "0");

export const formApiNames = {
  Dashboard: "Dashboard",
  Transactions: "Transactions",
  "Forex desk": "ForexDesk",
  Payments: "TTPayment",
  Transfers: "Transfer",
  Expenses: "Expenses",
  "Loan receipts": "LoanReceipt",
  Approvals: "Approval",
  Banks: "BankMaster",
  Companies: "Companies",
  Beneficiaries: "Beneficiaries",
  "Chart of accounts": "ChartOfAccount",
  "Opening balances": "OpeningBalance",
  "Lists of values": "Lookups",
  Calendar: "Calendar",
  Users: "Users",
  Roles: "Roles",
  "Registered forms": "RegisterForm",
  Reports: "Reports",
};

const formUiNames = Object.fromEntries(
  Object.entries(formApiNames).map(([ui, api]) => [api.toLowerCase(), ui]),
);
const formUiAliases = {
  bank: "Banks",
  payment: "Payments",
  "forex desk": "Forex desk",
  "chart of accounts": "Chart of accounts",
  "opening balance": "Opening balances",
  "list of value": "Lists of values",
  "list of values": "Lists of values",
  "loan receipt": "Loan receipts",
  "register forms": "Registered forms",
  "registered form": "Registered forms",
  approval: "Approvals",
  transfer: "Transfers",
  user: "Users",
  users: "Users",
  userscontroller: "Users",
  "users controller": "Users",
};

export const uiFormName = (name) => {
  const key = String(name || "")
    .trim()
    .toLowerCase();
  return formUiNames[key] || formUiAliases[key] || name;
};
export const apiFormName = (name) => formApiNames[name] || name;

const chartNatureFromApi = {
  asset: "Assets",
  assets: "Assets",
  liability: "Liabilities",
  liabilities: "Liabilities",
  equity: "Equity",
  income: "Income",
  revenue: "Income",
  expense: "Expenses",
  expenses: "Expenses",
};
const chartNatureToApi = {
  Assets: "Asset",
  Liabilities: "Liability",
  Equity: "Equity",
  Income: "Income",
  Expenses: "Expense",
};

export function mapChartAccount(raw = {}) {
  const Code = raw.accountCode || raw.Code || "";
  const parts = String(Code)
    .split("-")
    .filter(Boolean);
  const Level = Number(raw.level || raw.Level || parts.length || 1);
  const natureKey = String(raw.codeNature || raw.Nature || "")
    .trim()
    .toLowerCase();
  return {
    id: raw.accountId || raw.id || 0,
    Code,
    Name: raw.accountDesc || raw.Name || "",
    Nature: chartNatureFromApi[natureKey] || raw.Nature || "",
    Parent: raw.Parent || (Level <= 1 ? "Root" : parts.slice(0, -1).join("-")),
    Level,
    Status:
      raw.status === false || raw.Status === "Inactive" ? "Inactive" : "Active",
    segment1: raw.segment1 || parts[0] || "",
    segment2: raw.segment2 || parts[1] || "",
    segment3: raw.segment3 || parts[2] || "",
    segment4: raw.segment4 || parts[3] || "",
    segment5: raw.segment5 || parts[4] || "",
    codeType: raw.codeType || (Level === 5 ? "Detail" : "Group"),
    isDefault: !!raw.isDefault,
  };
}

export function chartAccountPayload(account = {}) {
  const parts = String(account.Code || "")
    .split("-")
    .filter(Boolean);
  return {
    level: account.Level || parts.length || 1,
    accountDesc: account.Name,
    segment1: account.segment1 || parts[0] || "",
    segment2: account.segment2 || parts[1] || "",
    segment3: account.segment3 || parts[2] || "",
    segment4: account.segment4 || parts[3] || "",
    codeNature: chartNatureToApi[account.Nature] || account.Nature || "",
    status: account.Status !== "Inactive",
  };
}

export function asDate(value) {
  if (!value) return "";
  let iso = "";
  if (typeof value === "string") iso = value.slice(0, 10);
  else if (value.year)
    iso = value.year + "-" + pad(value.month) + "-" + pad(value.day);
  return !iso || iso.startsWith("0001-") ? "" : iso;
}

export function asTime(value) {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 5);
  if (value.hour !== undefined) return pad(value.hour) + ":" + pad(value.minute);
  return "";
}

// DateOnly and TimeOnly travel as ISO date and time strings.
export function asApiDate(value) {
  return asDate(value) || null;
}
export function asApiTime(value) {
  const time = asTime(value);
  return time ? time + ":00" : null;
}
export function asApiDateTime(value) {
  const date = asDate(value);
  return date ? date + "T00:00:00" : null;
}

const active = (value) =>
  value === false || value === "Inactive" || value === "0" ? "Inactive" : "Active";
// Users API: true is Active, false is Inactive.
const userActive = (value) =>
  value === false ||
  value === "false" ||
  value === "Inactive" ||
  value === "0" ||
  value === 0
    ? "Inactive"
    : "Active";

function asList(value) {
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value.$values)) return value.$values;
  return null;
}

function field(raw, ...names) {
  if (!raw || typeof raw !== "object") return undefined;
  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(raw, name)) return raw[name];
  }
  const keys = Object.keys(raw);
  for (const name of names) {
    const found = keys.find(
      (key) => key.toLowerCase() === String(name).toLowerCase(),
    );
    if (found) return raw[found];
  }
  return undefined;
}

function firstList(...values) {
  for (const value of values) {
    const list = asList(value);
    if (list?.length) return list;
  }
  return [];
}

function truthyFlag(value) {
  return value === true || value === "true" || value === 1 || value === "1";
}

export function usableFunctions(rows = []) {
  return (rows || []).filter((row) => {
    if (!row || row.Status === "Inactive") return false;
    if (row.Rights?.length && !row.Rights.includes("View")) return false;
    const form = uiFormName(row.Form || row.functionName || row.description);
    return modules.includes(form);
  });
}

function loginRoleHeader(line = {}) {
  const nested = field(line, "role");
  return nested && typeof nested === "object" ? nested : line;
}

function loginRoleFunctions(line = {}) {
  const header = loginRoleHeader(line);
  return firstList(
    field(line, "functions"),
    field(line, "roleFunctions"),
    field(line, "forms"),
    field(header, "functions"),
    field(header, "roleFunctions"),
    field(header, "forms"),
  );
}

function loginRoleReports(line = {}) {
  const header = loginRoleHeader(line);
  return firstList(
    field(line, "reports"),
    field(header, "reports"),
  );
}

function loginFunctionRow(row) {
  if (typeof row === "string")
    return { functionName: row, vw: true, status: true };
  if (row && typeof row === "object" && field(row, "function") && typeof field(row, "function") === "object")
    return { ...field(row, "function"), ...row };
  return row || {};
}

function isLoginFunctionGrant(row) {
  if (!row || typeof row !== "object") return false;
  const roleName = field(row, "role", "roleName");
  const functionName = field(row, "functionName", "formName", "reportName");
  return typeof roleName === "string" && !!functionName && !asList(field(row, "functions"));
}

function grantRights(row) {
  const mapped = mapRoleFunction({
    ...row,
    vw: field(row, "vw", "view"),
    cr: field(row, "cr", "create"),
    ed: field(row, "ed", "edit"),
    print: field(row, "print"),
    post: field(row, "post"),
    cancel: field(row, "cancel"),
    approval: field(row, "approval", "approve"),
    status: field(row, "status", "Status"),
  });
  if (!mapped.Rights?.length) mapped.Rights = ["View"];
  if (field(row, "status", "Status") === "Active") mapped.Status = "Active";
  return mapped;
}

export function mapLoginRoles(rows = []) {
  const list = asList(rows) || [];
  if (!list.some(isLoginFunctionGrant)) return list.map(mapLoginRole);
  const groups = [];
  const index = new Map();
  for (const row of list) {
    if (!isLoginFunctionGrant(row)) {
      const mapped = mapLoginRole(row);
      if (mapped.Role || mapped.roleId) groups.push(mapped);
      continue;
    }
    const name = String(field(row, "role", "roleName") || "").trim();
    if (!name) continue;
    let group = index.get(name.toLowerCase());
    if (!group) {
      group = {
        Role: name,
        Status: "Active",
        Assigned: asDate(field(row, "assigned", "creationDate")) || "",
        application: name,
        Functions: [],
        Reports: [],
      };
      index.set(name.toLowerCase(), group);
      groups.push(group);
    }
    const type = String(field(row, "roleType") || "F").toUpperCase();
    if (type === "R" || type === "REPORT") {
      const report = mapRoleReport({
        reportName: field(row, "functionName", "reportName"),
        displayName: field(row, "description", "displayName"),
        status: field(row, "status") === "Inactive" ? false : true,
      });
      if (report.Report && !group.Reports.some((item) => item.Report === report.Report))
        group.Reports.push(report);
      continue;
    }
    const mapped = grantRights(row);
    const existing = group.Functions.find(
      (item) => item.Form === mapped.Form || item.functionName === mapped.functionName,
    );
    if (existing) {
      existing.Rights = [...new Set([...(existing.Rights || []), ...(mapped.Rights || [])])];
      if (mapped.Status !== "Inactive") existing.Status = "Active";
    } else if (mapped.Form || mapped.functionName) {
      group.Functions.push(mapped);
    }
  }
  return groups;
}

export function mapLoginRole(line = {}) {
  if (typeof line === "string")
    return {
      Role: line,
      Status: "Active",
      Assigned: "",
      Functions: [],
      Reports: [],
    };
  const header = loginRoleHeader(line);
  const functions = loginRoleFunctions(line).map(loginFunctionRow);
  const reports = loginRoleReports(line);
  const status = field(line, "status", "Status") ?? field(header, "status", "Status");
  let mappedFunctions = functions
    .map((row) => {
      const mapped = row.Form && row.Rights ? row : mapRoleFunction(row);
      if (!mapped.Rights?.length) mapped.Rights = ["View"];
      return mapped;
    })
    .filter((row) => row.Form || row.functionName);
  if (
    mappedFunctions.length &&
    mappedFunctions.every((row) => row.Status === "Inactive")
  )
    mappedFunctions = mappedFunctions.map((row) => ({
      ...row,
      Status: "Active",
    }));
  return {
    Role:
      field(header, "roleName", "Role", "name") ||
      field(line, "roleName", "Role", "name") ||
      field(header, "application") ||
      field(line, "application") ||
      "",
    Status:
      status === false ||
      status === "false" ||
      status === 0 ||
      status === "0" ||
      status === "Revoked" ||
      status === "Inactive"
        ? "Revoked"
        : "Active",
    Assigned: asDate(field(line, "creationDate") || field(header, "creationDate")) || "",
    roleId:
      field(header, "roleId") ||
      field(line, "roleId") ||
      field(header, "id") ||
      (field(line, "lineId") ? undefined : field(line, "id")),
    lineId: field(line, "lineId"),
    application: field(header, "application") || field(line, "application") || "",
    Functions: mappedFunctions,
    Reports: reports
      .map((row) => (row.Report ? row : mapRoleReport(row)))
      .filter((row) => row.Report),
  };
}

export function mapUser(raw = {}) {
  const start = asTime(raw.loginStartTime);
  const end = asTime(raw.loginEndTime);
  const roleRows = firstList(
    field(raw, "roles"),
    field(raw, "appUserLine"),
    field(raw, "userRoles"),
  );
  const roles = mapLoginRoles(roleRows);
  return {
    id: field(raw, "id"),
    Username: field(raw, "userName", "username", "Username") || "",
    "First name": field(raw, "firstName") || "",
    "Last name": field(raw, "lastName") || "",
    Email: field(raw, "email") || "",
    Mobile: field(raw, "mobile", "phoneNumber") || "",
    From: asDate(raw.dateFrom),
    Until: asDate(raw.dateTo),
    Status: userActive(field(raw, "status", "Status")),
    Dashboard: raw.dashboard !== false,
    RestrictLogin:
      raw.loginTime === true || raw.loginTime === "true" || raw.loginTime === 1
        ? !!(start && end && start !== end)
        : raw.loginTime === false ||
            raw.loginTime === "false" ||
            raw.loginTime === 0
          ? false
          : !!(start && end && start !== end),
    StartTime: start,
    EndTime: end,
    Sunday: !!raw.sunday,
    Roles: roles.filter((r) => r.Role || r.roleId),
    userId: raw.userId || raw.id,
  };
}

export function userPayload(user, data) {
  const roles = data?.Roles || [];
  return {
    id: user.id || 0,
    userName: user.Username,
    firstName: user["First name"],
    lastName: user["Last name"] || "",
    password: user.Password || undefined,
    mobile: user.Mobile,
    email: user.Email,
    dateFrom: asApiDate(user.From),
    dateTo: asApiDate(user.Until),
    dashboard: user.Dashboard !== false,
    loginStartTime: user.RestrictLogin ? asApiTime(user.StartTime) : null,
    loginEndTime: user.RestrictLogin ? asApiTime(user.EndTime) : null,
    sunday: !!user.Sunday,
    status: user.Status !== "Inactive",
    userId: user.userId || user.id || 0,
    appUserLine: (user.Roles || [])
      .filter((r) => r.Role)
      .map((r) => {
        const role = roles.find((x) => x.Name === r.Role);
        return {
          lineId: r.lineId || 0,
          // Send the role's own id. The list position is only a fallback for
          // demo roles, which have none.
          roleId:
            r.roleId ||
            role?.id ||
            roles.findIndex((x) => x.Name === r.Role) + 1,
          application: r.application || role?.Application || "",
          creationDate: r.Assigned
            ? new Date(r.Assigned + "T00:00:00").toISOString()
            : new Date().toISOString(),
          status: r.Status !== "Revoked" && r.Status !== "Inactive",
          userId: user.id || 0,
        };
      }),
  };
}

// POST UsersController/Create body. New users always send id 0 and a password.
export function createUserPayload(user, data) {
  const body = userPayload({ ...user, id: 0 }, data);
  return {
    id: 0,
    userName: body.userName,
    firstName: body.firstName,
    lastName: body.lastName,
    password: user.Password || "",
    mobile: body.mobile,
    email: body.email,
    dateFrom: body.dateFrom,
    dateTo: body.dateTo,
    dashboard: body.dashboard,
    loginStartTime: body.loginStartTime,
    loginEndTime: body.loginEndTime,
    sunday: body.sunday,
    status: body.status,
    userId: user.userId || 0,
    appUserLine: body.appUserLine.map((line) => ({ ...line, userId: 0 })),
  };
}

// PUT UsersController/UpdateById/${id} body. Same AppUser fields as Create.
export function updateUserPayload(user, data) {
  const id = user.id || 0;
  const body = userPayload({ ...user, id }, data);
  return {
    id,
    userName: body.userName,
    firstName: body.firstName,
    lastName: body.lastName,
    password: user.Password || null,
    mobile: body.mobile,
    email: body.email,
    dateFrom: body.dateFrom,
    dateTo: body.dateTo,
    dashboard: body.dashboard,
    loginStartTime: body.loginStartTime,
    loginEndTime: body.loginEndTime,
    sunday: body.sunday,
    status: body.status,
    userId: user.userId || id,
    appUserLine: body.appUserLine.map((line) => ({ ...line, userId: id })),
  };
}

export function mapBank(raw = {}) {
  const status = active(raw.status);
  const display =
    raw.displayReport === "No" || raw.displayReport === false ? "No" : "Yes";
  return {
    id: raw.id || raw.bankId || 0,
    Name: raw.bankName || "",
    "Short name": raw.bankShortName || raw.bankName || "",
    Currency: raw.currency || "USD",
    "Account title": raw.accountTitle || raw.bankName || "",
    "Account number": raw.accountNumber || "",
    "Bank type": raw.bankType || "Bank",
    Use: raw.bankUse || "Transfer",
    Status: status,
    "Display on reports": display,
    "Operating unit": raw.operatingUnit || "Head office",
    "Bank code": raw.bankShortName || raw.accountNumber || raw.bankName || "",
    "GL code": raw.accountId ? String(raw.accountId) : "0000",
    accountId: raw.accountId || 0,
    userId: raw.userId || 0,
    ...(raw.openingDate ? { "Opening date": asDate(raw.openingDate) } : {}),
    ...(raw.openingBalance !== undefined
      ? { "Opening balance": raw.openingBalance }
      : {}),
    ...(raw.usdRate || raw.currency === "USD"
      ? { usdRate: raw.usdRate || 1 }
      : {}),
  };
}

export function bankPayload(bank, userId) {
  return {
    bankName: bank.Name,
    bankShortName: bank["Short name"] || bank.Name,
    currency: bank.Currency,
    accountTitle: bank["Account title"],
    accountNumber: bank["Account number"],
    bankType: bank["Bank type"] || "Bank",
    bankUse: bank.Use || "Transfer",
    status: bank.Status !== "Inactive",
    accountId: Number(bank.accountId || bank["GL code"]) || 0,
    displayReport: bank["Display on reports"] || "Yes",
    operatingUnit: bank["Operating unit"] || "Head office",
    userId: userId || bank.userId || 0,
  };
}

export function mapForm(raw = {}) {
  const apiName = raw.name || "";
  const Name = uiFormName(apiName);
  const Type = raw.formType === "Report" ? "Report" : "Form";
  return {
    id: raw.id,
    Type,
    Name,
    apiName,
    Prompt: raw.prompt || Name,
    "Trans type": raw.transType || "",
    Application: applications.includes(raw.application)
      ? raw.application
      : formApplication[Name] || "Management",
    Linked: raw.rptLinkedFrm ? "Yes" : "No",
    Status: active(raw.status),
    userId: raw.userId || raw.createdBy || 0,
  };
}

export function formPayload(form, userId) {
  return {
    id: form.id || 0,
    name: form.apiName || apiFormName(form.Name),
    prompt: form.Prompt || form.Name,
    formType: form.Type || "Form",
    transType: form["Trans type"] || "",
    application: form.Application || formApplication[form.Name] || "Management",
    rptLinkedFrm: form.Linked === "Yes",
    status: form.Status !== "Inactive",
    userId: userId || form.userId || 0,
  };
}

// POST RegisterForm/Create body. New forms always send id 0.
export function createFormPayload(form, userId) {
  return { ...formPayload(form, userId), id: 0 };
}

// PUT RegisterForm/UpdateById/${id} body.
export function updateFormPayload(form, userId) {
  const id = form.id || 0;
  return { ...formPayload(form, userId), id };
}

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
  if (typeof raw === "string") raw = { functionName: raw, vw: true, status: true };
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
    .filter(([key]) => truthyFlag(rightsSource[key]))
    .map(([, right]) => right);
  const status = field(raw, "status", "Status");
  return {
    id: field(raw, "id"),
    Form,
    Rights: raw.Rights?.length ? raw.Rights : flagged,
    Status:
      status === false || status === "Inactive" || status === "0" || status === 0
        ? "Inactive"
        : "Active",
    formId: field(raw, "formId") || 0,
    operatingUnit: field(raw, "operatingUnit") || "",
    description: field(raw, "description") || Form,
    functionName: field(raw, "functionName") || apiFormName(Form),
  };
}

export function mapRoleReport(raw = {}) {
  return {
    id: raw.id,
    Report: raw.reportName || raw.Report || raw.name || "",
    Display: raw.displayName || raw.Display || "",
    Status: raw.Status || (raw.status === false ? "Inactive" : "Active"),
    formId: raw.formId || 0,
    operatingUnit: raw.operatingUnit || "",
  };
}

export function roleFunctionsFrom(raw = {}) {
  const header = raw.role && typeof raw.role === "object" ? raw.role : raw;
  const rows =
    asList(raw.functions) ||
    asList(raw.Functions) ||
    asList(header.functions) ||
    asList(header.Functions);
  return rows;
}

export function roleReportsFrom(raw = {}) {
  const header = raw.role && typeof raw.role === "object" ? raw.role : raw;
  const rows =
    asList(raw.reports) ||
    asList(raw.Reports) ||
    asList(header.reports) ||
    asList(header.Reports);
  return rows;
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
  const header = raw.role && typeof raw.role === "object" ? raw.role : raw;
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
    dateFrom: asApiDateTime(role.From) || asApiDateTime(new Date().toISOString()),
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

function named(list, id, key = "id") {
  return (list || []).find((row) => row[key] && row[key] === id);
}

export function mapTTPayment(raw = {}, data = {}) {
  const company = named(data.Companies, raw.companyId);
  const beneficiary = named(data.Beneficiaries, raw.beneficiaryId);
  const bank = named(data.Banks, raw.fundingBank);
  return {
    type: "TT payment",
    apiId: raw.id,
    id: raw.docNum || raw.transNum || (raw.id ? "TT-" + raw.id : ""),
    date: asDate(raw.transDate),
    mode: raw.paymentMode || "",
    companyId: raw.companyId || 0,
    company: company?.Name || raw.company || "",
    beneficiaryId: raw.beneficiaryId || 0,
    beneficiary: beneficiary?.Name || raw.beneficiary || "",
    recipientCountry: raw.receivingCountry || "",
    destination: raw.receivingCountry || "",
    currency: raw.receivingCurrency || "",
    amount: raw.receivingAmount ?? "",
    rate: raw.exchangeRate ?? "",
    defaultRate: raw.defaultExchangeRate ?? "",
    fee: raw.swiftCharges ?? "",
    invoice: raw.invoiceRef || "",
    approvedOn: asDate(raw.approvalDate) || "",
    bankId: raw.fundingBank || 0,
    bank: bank?.Name || "",
    bankRate: raw.bankRate ?? "",
    bankFee: raw.bankSwiftCharges ?? "",
    status: raw.status || "Draft",
    operatingUnit: raw.operatingUnit || "",
    ttVersion: 2,
    target: company?.Currencies?.[0]?.currency || "UGX",
  };
}

export function ttPaymentPayload(record, data = {}) {
  const company = (data.Companies || []).find((row) => row.Name === record.company);
  const beneficiary = (data.Beneficiaries || []).find(
    (row) => row.Name === record.beneficiary && row.Company === record.company,
  );
  const bank = (data.Banks || []).find((row) => row.Name === record.bank);
  return {
    id: record.apiId || 0,
    docNum: String(record.id || ""),
    transNum: String(record.id || ""),
    transDate: asApiDate(record.date) || asDate(record.date),
    paymentMode: record.mode || "",
    companyId: record.companyId || company?.id || 0,
    receivingCountry: record.recipientCountry || record.destination || "",
    receivingCurrency: record.currency || "",
    receivingAmount: Number(record.amount) || 0,
    exchangeRate: Number(record.rate) || 0,
    defaultExchangeRate: Number(record.defaultRate || record.rate) || 0,
    swiftCharges: Number(record.fee) || 0,
    beneficiaryId: record.beneficiaryId || beneficiary?.id || 0,
    invoiceRef: record.invoice || "",
    approvalDate: record.approvedOn ? asApiDateTime(record.approvedOn) : null,
    fundingBank: record.bankId || bank?.id || 0,
    bankRate: Number(record.bankRate) || 0,
    bankSwiftCharges: Number(record.bankFee) || 0,
    status: record.status || "Draft",
    operatingUnit: record.operatingUnit || "DF",
  };
}

export function createTTPaymentPayload(record, data) {
  return { ...ttPaymentPayload(record, data), id: 0 };
}

export function updateTTPaymentPayload(record, data) {
  const id = record.apiId || 0;
  return { ...ttPaymentPayload(record, data), id };
}

export function mergeTTPayments(localRows, remote, data = {}) {
  const others = (localRows || []).filter((row) => row.type !== "TT payment");
  const local = (localRows || []).filter((row) => row.type === "TT payment");
  const next = [];
  const seen = new Set();
  for (const payment of remote) {
    const mapped = payment.type ? payment : mapTTPayment(payment, data);
    const match = local.find(
      (row) =>
        (mapped.apiId && row.apiId === mapped.apiId) ||
        (mapped.id && row.id === mapped.id),
    );
    next.push({
      ...match,
      ...mapped,
      id: match?.id || mapped.id,
      company: mapped.company || match?.company || "",
      beneficiary: mapped.beneficiary || match?.beneficiary || "",
      target: match?.target || mapped.target || "UGX",
      sender: match?.sender || mapped.sender,
      internalRate: match?.internalRate ?? mapped.internalRate,
      recipientBank: match?.recipientBank || mapped.recipientBank,
      swift: match?.swift || mapped.swift,
      accountEnd: match?.accountEnd || mapped.accountEnd,
    });
    seen.add(mapped.apiId || mapped.id);
  }
  for (const row of local)
    if (!row.apiId && !seen.has(row.id)) next.push(row);
  return [...next, ...others];
}

const deskType = (value) =>
  /sell/i.test(value || "") ? "Forex sell" : "Forex buy";

export function mapFrontDesk(raw = {}, data = {}) {
  const bank =
    named(data.Banks, raw.fBankID) ||
    named(data.Banks, raw.sBankID) ||
    {};
  const posted = raw.isPosted === true || raw.status === "Posted";
  return {
    type: deskType(raw.transType),
    apiId: raw.id,
    id: raw.docNum || (raw.id ? "FD-" + raw.id : ""),
    date: asDate(raw.transDate),
    bank: bank.Name || raw.bank || "",
    bankId: raw.fBankID || raw.sBankID || 0,
    currency: raw.fCurrency || "",
    target: raw.sCurrency || "UGX",
    amount: raw.fAmount ?? "",
    settlement: raw.sAmount ?? "",
    rate: raw.exRate ?? "",
    // Shillings per USD. The server stores 0 when it was never entered.
    usdRate:
      raw.sDefExRate || (raw.fCurrency === "USD" ? raw.exRate : "") || "",
    fee: 0,
    note: raw.remarks || "",
    status: raw.status || (posted ? "Posted" : "Draft"),
    operatingUnit: raw.operatingUnit || "",
    // Sent back on an update, so the server does not lose them.
    createdBy: raw.createdBy || 0,
    creationDate: raw.creationDate || null,
  };
}

// Body of the FrontDesks endpoints. F is the foreign currency, S the shilling
// side. Default rates are units per USD, so a USD ticket has an F rate of 1.
function frontDeskPayload(record, data = {}) {
  const bank = (data.Banks || []).find((row) => row.Name === record.bank);
  const amount = Number(record.amount) || 0;
  const rate = Number(record.rate) || 0;
  const usdRate = Number(record.usdRate) || 0;
  const bankId = bank?.id || record.bankId || 0;
  return {
    docNum: String(record.id || ""),
    transDate: asApiDate(record.date),
    transType: record.type || "Forex buy",
    remarks: record.note || "",
    fAmount: amount,
    // Recalculate: after an edit the stored settlement and bank id are old.
    sAmount: Math.round(amount * rate * 100) / 100,
    fCurrency: record.currency || "",
    sCurrency: record.target || "UGX",
    exRate: rate,
    sDefExRate: usdRate,
    fDefExRate:
      record.currency === "USD"
        ? 1
        : rate
          ? Number((usdRate / rate).toFixed(8))
          : 0,
    // One dealer account holds both currencies of a ticket.
    sBankID: bankId,
    fBankID: bankId,
    isPosted: record.status === "Posted",
    status: record.status || "Draft",
    operatingUnit: record.operatingUnit || "DF",
  };
}

// POST FrontDesks/Create body.
export function createFrontDeskPayload(record, data, userId) {
  return {
    ...frontDeskPayload(record, data),
    id: 0,
    createdBy: userId || 0,
    updatedBy: userId || 0,
  };
}

// PUT FrontDesks/UpdateById/${id} body.
export function updateFrontDeskPayload(record, data, userId) {
  return {
    ...frontDeskPayload(record, data),
    id: record.apiId,
    createdBy: record.createdBy || 0,
    creationDate: record.creationDate || null,
    updatedBy: userId || 0,
  };
}

export function mergeFrontDesks(localRows, remote, data = {}) {
  const desk = (row) => row.type === "Forex buy" || row.type === "Forex sell";
  const others = (localRows || []).filter((row) => !desk(row));
  const local = (localRows || []).filter(desk);
  const next = [];
  for (const row of remote) {
    const mapped = row.type ? row : mapFrontDesk(row, data);
    const match = local.find(
      (item) =>
        (mapped.apiId && item.apiId === mapped.apiId) ||
        (mapped.id && item.id === mapped.id),
    );
    next.push({
      ...match,
      ...mapped,
      id: match?.id || mapped.id,
      bank: mapped.bank || match?.bank || "",
    });
  }
  return [...next, ...others];
}

function accountIdOf(account, data = {}) {
  const text = String(account || "");
  const code = text.split(" · ")[0];
  const chart = data["Chart of accounts"] || [];
  const banks = data.Banks || [];
  // Try exact matches first. A partial match alone would post
  // "Bank · Stanbic USD" to the account of a bank called "Stanbic".
  const exact = chart.find((row) => row.Code === code || row.Name === text);
  if (exact?.id) return exact.id;
  const bank =
    banks.find((row) =>
      ["Bank · ", "Desk · "].some((prefix) => prefix + row.Name === text),
    ) ||
    banks.find((row) => row.accountId && text.includes(String(row.accountId)));
  if (bank?.accountId) return bank.accountId;
  const named = chart.find((row) => row.Name && text.endsWith(row.Name));
  if (named?.id) return named.id;
  const digits = Number(code.replace(/\D/g, ""));
  return Number.isSafeInteger(digits) ? digits : 0;
}

function accountNameOf(accountId, data = {}) {
  const chart = (data["Chart of accounts"] || []).find(
    (row) => row.id === accountId,
  );
  if (chart) return chart.Code + " · " + chart.Name;
  const bank = (data.Banks || []).find((row) => row.accountId === accountId);
  if (bank) return (bank.Use === "Desk" ? "Desk · " : "Bank · ") + bank.Name;
  return accountId ? "Account " + accountId : "";
}

export function mapJournalLine(raw = {}, data = {}) {
  const debit = Number(raw.debit) || 0;
  const credit = Number(raw.credit) || 0;
  const units = Math.round((debit - credit) * 100);
  const rate = Number(raw.exchangeRate) || 1;
  const currency = raw.currency || "USD";
  return {
    lineId: raw.lineId || raw.id || 0,
    accountId: raw.accountId || 0,
    account: accountNameOf(raw.accountId, data),
    currency,
    rate: currency === "USD" ? 1 : rate,
    debit,
    credit,
    units,
    usd: Math.round(units / (currency === "USD" ? 1 : rate || 1)),
    operatingUnit: raw.operatingUnit || "",
  };
}

export function journalLinePayload(line, data = {}) {
  const units = Number(line.units);
  const amount = Number.isFinite(units)
    ? Math.abs(units) / 100
    : Number(line.amount) || 0;
  const debit = line.debit ?? (units > 0 || line.side === "debit" ? amount : 0);
  const credit =
    line.credit ?? (units < 0 || line.side === "credit" ? amount : 0);
  return {
    lineId: line.lineId || 0,
    accountId: line.accountId || accountIdOf(line.account, data),
    currency: line.currency || "USD",
    exchangeRate: Number(line.rate || line.exchangeRate) || 1,
    debit: Number(debit) || 0,
    credit: Number(credit) || 0,
    operatingUnit: line.operatingUnit || "DF",
  };
}

export function mapJournal(raw = {}, data = {}) {
  const lines = (raw.lines || []).map((line) => mapJournalLine(line, data));
  return {
    apiId: raw.id,
    id: raw.id ? "JV-" + String(raw.id).padStart(5, "0") : "",
    type: raw.transType || "Voucher",
    date: asDate(raw.transDate),
    note: raw.narration || "",
    status: raw.status || "Posted",
    operatingUnit: raw.operatingUnit || "",
    userId: raw.userId || 0,
    lines,
  };
}

export function journalPayload(record, data = {}, userId) {
  return {
    id: record.apiId || 0,
    transType: record.type || record.transType || "Voucher",
    transDate: asApiDateTime(record.date),
    narration: record.note || record.narration || "",
    status: record.status || "Posted",
    operatingUnit: record.operatingUnit || "DF",
    userId: userId || record.userId || 0,
    lines: (record.lines || []).map((line) => journalLinePayload(line, data)),
  };
}

export function journalLinesFrom(record, data = {}) {
  if (record.lines?.length && record.debit == null) return record.lines;
  if (record.debit && record.credit) {
    const amount = Number(record.amount) || 0;
    return [
      {
        account: record.debit,
        currency: record.currency,
        rate: record.usdRate || record.rate || 1,
        debit: amount,
        credit: 0,
        units: Math.round(amount * 100),
      },
      {
        account: record.credit,
        currency: record.currency,
        rate: record.usdRate || record.rate || 1,
        debit: 0,
        credit: amount,
        units: -Math.round(amount * 100),
      },
    ];
  }
  return [];
}

export function mergeJournals(local = [], remote = []) {
  const next = [];
  const seen = new Set();
  for (const journal of remote) {
    const match = local.find(
      (row) =>
        (journal.apiId && row.apiId === journal.apiId) ||
        (journal.id && row.id === journal.id),
    );
    next.push({
      ...match,
      ...journal,
      id: match?.id || journal.id,
      lines: journal.lines?.length ? journal.lines : match?.lines || [],
    });
    seen.add(journal.apiId || journal.id);
  }
  for (const row of local)
    if (!row.apiId && !seen.has(row.id)) next.push(row);
  return next;
}

export function mergeBanks(local, remote) {
  const next = local.map((bank) => ({ ...bank }));
  for (const bank of remote) {
    const i = next.findIndex(
      (row) =>
        (bank.id && row.id === bank.id) ||
        (bank["Account number"] &&
          row["Account number"] === bank["Account number"]),
    );
    if (i >= 0)
      next[i] = {
        ...next[i],
        ...bank,
        "Opening date": bank["Opening date"] || next[i]["Opening date"],
        "Opening balance":
          bank["Opening balance"] ?? next[i]["Opening balance"],
        usdRate: bank.usdRate ?? next[i].usdRate,
      };
    else next.unshift(bank);
  }
  return next;
}

export function mergeUsers(local, remote) {
  const next = [];
  const seen = new Set();
  for (const user of remote) {
    const match = local.find(
      (row) =>
        (user.id && row.id === user.id) ||
        row.Username?.toLowerCase() === user.Username.toLowerCase(),
    );
    next.push({
      ...match,
      ...user,
      Roles: user.Roles?.length ? user.Roles : match?.Roles || [],
      passwordSalt: match?.passwordSalt,
      passwordHash: match?.passwordHash,
    });
    seen.add(user.Username.toLowerCase());
  }
  for (const user of local)
    if (!seen.has(user.Username.toLowerCase())) next.push(user);
  return next;
}

export function mergeForms(local, remote) {
  const next = local.map((form) => ({ ...form }));
  for (const form of remote) {
    const i = next.findIndex(
      (row) =>
        (form.id && row.id === form.id) ||
        (row.Type === form.Type && row.Name === form.Name),
    );
    if (i >= 0) next[i] = { ...next[i], ...form, Name: next[i].Name };
    else next.push(form);
  }
  for (const name of modules)
    if (!next.some((row) => row.Type === "Form" && row.Name === name))
      next.push({
        Type: "Form",
        Name: name,
        Prompt: name,
        Application: formApplication[name],
        Status: "Active",
        Linked: "No",
      });
  return next;
}

function catalogRole(data, role) {
  const roles = data.Roles || [];
  if (role.roleId) {
    const byId = roles.find((item) => item.id === role.roleId);
    if (byId) return byId;
  }
  return roles.find((item) => role.Role && item.Name === role.Role);
}

export function sessionUser(raw, data) {
  const user = mapUser(raw);
  const local = (data.Users || []).find(
    (row) =>
      row.Username?.toLowerCase() === user.Username.toLowerCase() ||
      (user.Email && row.Email?.toLowerCase() === user.Email.toLowerCase()),
  );
  const mapped = (user.Roles || []).map((role) => {
    const match = catalogRole(data, role);
    if (!match) return role;
    return {
      ...role,
      Role: match.Name || role.Role,
      application: role.application || match.Application,
      Functions: usableFunctions(role.Functions).length
        ? role.Functions
        : match.Forms || [],
      Reports: role.Reports?.length ? role.Reports : match.Reports || [],
    };
  });
  const Roles = mapped.some((role) => role.Role && role.Status !== "Revoked")
    ? mapped
    : local?.Roles?.length
      ? local.Roles
      : (data.Roles || [])
          .filter((role) => role.locked)
          .map((role) => ({
            Role: role.Name,
            Status: "Active",
            Assigned: user.From || "",
            application: role.Application,
            Functions: role.Forms || [],
            Reports: role.Reports || [],
          }));
  return {
    ...local,
    ...user,
    Username: user.Username || local?.Username,
    Status: "Active",
    Dashboard: user.Dashboard !== false,
    Roles,
  };
}

const lookupName = (raw = {}) => raw.code || raw.Code || raw.List || "";

export function mapLookupLine(raw = {}, list = "", order = 1) {
  return {
    List: list,
    Code: raw.lineCode || raw.Code || "",
    Value: raw.codeDesc || raw.Value || raw.lineCode || "",
    Order: order,
    Status: "Active",
    lineId: raw.lineId || raw.id || 0,
  };
}

export function mapLookup(raw = {}) {
  const header = raw.header && typeof raw.header === "object" ? raw.header : raw;
  const list = lookupName(header);
  const lines = raw.lines || raw.Lines || header.lines || header.Lines || raw.lookupLine || [];
  return {
    id: header.id || 0,
    code: list,
    application: header.application || "",
    userId: header.userId || 0,
    lines: lines.map((line, i) => mapLookupLine(line, list, i + 1)),
  };
}

export function lookupLinePayload(row) {
  return {
    lineId: row.lineId || 0,
    lineCode: row.Code,
    codeDesc: row.Value,
  };
}

export function lookupPayload(header, rows, userId) {
  return {
    id: header.id || 0,
    code: header.code || header.List,
    application: header.application || "Management",
    userId: userId || header.userId || 0,
    lines: (rows || []).map(lookupLinePayload),
  };
}

export function flattenLookups(headers = []) {
  return headers.flatMap((header) =>
    (header.lines || []).map((line, i) => ({
      ...line,
      List: header.code || line.List,
      Order: line.Order || i + 1,
      lookupId: header.id,
      application: header.application,
    })),
  );
}

export function mapCompanyCurrency(raw = {}) {
  const currency = raw.currencyName || raw.currency || raw.Currency || "USD";
  const debit = Number(raw.debit) || 0;
  const credit = Number(raw.credit) || 0;
  return {
    currencyId: raw.currencyId || raw.id || 0,
    currency,
    balance: raw.balance ?? debit - credit,
    debit,
    credit,
    status: raw.status || "Active",
    usdRate: raw.usdRate,
  };
}

export function currencyPayload(row) {
  const balance = Number(row.balance) || 0;
  return {
    currencyId: row.currencyId || 0,
    currencyName: row.currency,
    debit: balance > 0 ? balance : 0,
    credit: balance < 0 ? -balance : 0,
    status: row.status || "Active",
  };
}

export function mapCompanyFile(raw = {}) {
  if (typeof raw === "string" && raw.trim())
    return { id: raw.trim(), fileId: 0, name: raw.trim(), filePath: "" };
  if (!raw || typeof raw !== "object") return null;
  const fileId = raw.fileId || raw.FileId || raw.id || 0;
  const name = raw.fileName || raw.FileName || raw.name || "";
  const filePath = raw.filePath || raw.FilePath || "";
  if (!fileId && !name && !filePath) return null;
  return {
    id: fileId || filePath || name,
    fileId,
    name: name || "Supporting PDF",
    filePath,
  };
}

export function filePayload(file) {
  return {
    fileId: file?.fileId || 0,
    fileName: file?.name || file?.fileName || "",
    filePath: file?.filePath || String(file?.id || ""),
  };
}

export function mapBeneficiary(raw = {}, company = "") {
  return {
    id: raw.beneficiaryId || raw.id || 0,
    Name: raw.beneficiaryName || raw.Name || "",
    Company: company || raw.Company || raw.companyName || "",
    Country: raw.beneficiaryCountry || raw.country || raw.Country || "",
    "Country code": raw.countryCode || raw["Country code"] || "",
    City: raw.city || raw.City || "",
    Address: raw.beneficiaryAddress || raw.Address || "",
    Currency: raw.beneficiaryCurrency || raw.Currency || "",
    "Account number": raw.accountNumber || raw["Account number"] || "",
    IBAN: raw.iban || raw.IBAN || "",
    SWIFT: raw.swiftCode || raw.SWIFT || "",
    Bank: raw.bankName || raw.Bank || "",
    Branch: raw.branch || raw.Branch || "",
    "Bank address": raw.bankAddress || raw["Bank address"] || "",
    Status: raw.status || "Active",
    companyId: raw.companyId || raw.headerId || 0,
  };
}

export function beneficiaryPayload(row) {
  return {
    beneficiaryId: row.id || 0,
    beneficiaryCountry: row.Country,
    bankName: row.Bank,
    swiftCode: row.SWIFT,
    country: row.Country,
    countryCode: row["Country code"] || "",
    city: row.City,
    branch: row.Branch,
    bankAddress: row["Bank address"],
    beneficiaryName: row.Name,
    beneficiaryCurrency: row.Currency,
    accountNumber: row["Account number"],
    iban: row.IBAN || "",
    status: row.Status || "Active",
  };
}

export function mapCompany(raw = {}) {
  const nested = raw.company && typeof raw.company === "object" ? raw.company : null;
  if (nested) {
    raw = {
      ...nested,
      currencies: raw.currencies || nested.currencies || nested.Currencies,
      beneficiaries:
        raw.beneficiaries || nested.beneficiaries || nested.Beneficiaries,
      files:
        (Array.isArray(raw.files) && raw.files.length && raw.files) ||
        (Array.isArray(raw.Files) && raw.Files.length && raw.Files) ||
        nested.files ||
        nested.Files ||
        raw.files ||
        raw.Files,
    };
  }
  const type = raw.accountType || raw.Type || "Company";
  const currencies = (raw.currencies || raw.Currencies || []).map(
    mapCompanyCurrency,
  );
  const files = (raw.files || raw.Files || [])
    .map(mapCompanyFile)
    .filter(Boolean);
  const id = raw.companyId || raw.id || 0;
  return {
    id,
    companyId: id,
    Code: raw.companyCode || raw.Code || (id ? "C" + id : ""),
    Type: type === "Business" ? "Company" : type,
    Name: raw.accountName || raw.Name || "",
    Customer: raw.customerName || raw.Customer || raw.Director || "",
    Director: raw.customerName || raw.Director || "",
    Mobile: raw.mobile || raw.Mobile || "",
    Address: raw.address || raw.Address || "",
    Country: raw.country || raw.Country || "",
    Email: raw.email || raw.Email || "",
    "Credit limit": raw.creditLimit ?? raw["Credit limit"] ?? "",
    limitCurrency: "USD",
    Status: raw.status === false ? "Inactive" : "Active",
    isDefault: !!raw.isDefault,
    userId: raw.userId || 0,
    Currencies: currencies,
    Beneficiaries: (raw.beneficiaries || raw.Beneficiaries || []).map((row) =>
      mapBeneficiary(row, raw.accountName || raw.Name || ""),
    ),
    attachment: files[0] || raw.attachment || null,
    files,
  };
}

export function companyPayload(company, userId) {
  return {
    companyId: company.id || company.companyId || 0,
    companyCode: company.Code,
    accountType: company.Type === "Business" ? "Company" : company.Type,
    accountName: company.Name,
    customerName: company.Customer || company.Director || company.Name,
    mobile: company.Mobile || "",
    address: company.Address || "",
    country: company.Country || "",
    email: company.Email || "",
    creditLimit: Number(company["Credit limit"]) || 0,
    status: company.Status !== "Inactive",
    isDefault: !!company.isDefault,
    userId: userId || company.userId || 0,
    currencies: (company.Currencies || []).map((row) => currencyPayload(row)),
    files: company.attachment
      ? [filePayload(company.attachment)]
      : (company.files || []).map(filePayload),
  };
}

export function mergeLookups(local, remote) {
  if (!remote.length) return local;
  const next = [];
  const seen = new Set();
  for (const row of remote) {
    const match = local.find(
      (item) =>
        (row.lineId && item.lineId === row.lineId) ||
        (item.List === row.List &&
          item.Code?.toLowerCase() === row.Code?.toLowerCase()),
    );
    next.push({
      ...match,
      ...row,
      Status: match?.Status || row.Status || "Active",
      system: match?.system,
      Order: row.Order || match?.Order || next.length + 1,
    });
    seen.add(row.List + ":" + String(row.Code).toLowerCase());
  }
  for (const row of local)
    if (!seen.has(row.List + ":" + String(row.Code).toLowerCase()))
      next.push(row);
  return next;
}

export function mergeCompanies(local, remote) {
  if (!remote.length) return local;
  const next = [];
  const seen = new Set();
  for (const company of remote) {
    const match = local.find(
      (row) =>
        (company.id && row.id === company.id) ||
        row.Name?.toLowerCase() === company.Name.toLowerCase() ||
        (company.Code && row.Code === company.Code),
    );
    next.push({
      ...match,
      ...company,
      Currencies: company.Currencies?.length
        ? company.Currencies
        : match?.Currencies || [],
      attachment:
        typeof match?.attachment?.id === "string"
          ? match.attachment
          : company.attachment || match?.attachment || null,
      "Opening date": company["Opening date"] || match?.["Opening date"],
    });
    seen.add((company.Name || "").toLowerCase());
  }
  for (const company of local)
    if (!seen.has((company.Name || "").toLowerCase())) next.push(company);
  return next;
}

export function mergeBeneficiaries(local, remote) {
  if (!remote.length) return local;
  const next = [];
  const seen = new Set();
  for (const row of remote) {
    const match = local.find(
      (item) =>
        (row.id && item.id === row.id) ||
        (item.Company === row.Company &&
          item.Name?.toLowerCase() === row.Name.toLowerCase()),
    );
    next.push({ ...match, ...row });
    seen.add(row.Company + ":" + String(row.Name).toLowerCase());
  }
  for (const row of local)
    if (!seen.has(row.Company + ":" + String(row.Name).toLowerCase()))
      next.push(row);
  return next;
}

function calendarStatus(value) {
  const text = String(value || "").trim();
  if (/^open$/i.test(text)) return "Open";
  if (/^closed$/i.test(text)) return "Closed";
  if (/not\s*(open|started)|notopened/i.test(text)) return "Not Opened";
  return text || "Not Opened";
}

export function mapCalendarLine(raw = {}, fiscalYear = "") {
  const period = raw.periodName || raw.Period || raw.period || "";
  const start = asDate(
    raw.periodStartDate || raw.startDate || raw["Start date"],
  );
  const end = asDate(raw.periodEndDate || raw.endDate || raw["End date"]);
  const year =
    String(fiscalYear || raw.fiscalYear || "").slice(0, 4) ||
    (start ? start.slice(0, 4) : "");
  const adjusting = !!(raw.adjusting || /^ADJ-/i.test(period));
  const month = periodKey(period, year);
  return {
    id: raw.lineId || raw.id || 0,
    lineId: raw.lineId || raw.id || 0,
    headerId: raw.headerId || raw.calendarId || 0,
    Period: period,
    Status: calendarStatus(raw.status || raw.Status),
    "Start date": start,
    "End date": end,
    Quarter:
      raw.quarter ||
      raw.Quarter ||
      (month ? Math.ceil(+month.slice(5) / 3) : adjusting ? 4 : ""),
    adjusting,
    key: adjusting ? "" : month,
  };
}

export function mapCalendar(raw = {}) {
  const nested =
    raw.calendar && typeof raw.calendar === "object"
      ? raw.calendar
      : raw.header && typeof raw.header === "object"
        ? raw.header
        : null;
  if (nested) {
    raw = {
      ...nested,
      lines: raw.lines || raw.calendarLines || nested.lines || nested.calendarLines,
    };
  }
  const id = raw.calendarId || raw.id || 0;
  const fiscalYear = String(raw.fiscalYear || raw.FiscalYear || "");
  const start = asDate(raw.startDate || raw.StartDate);
  const end = asDate(raw.endDate || raw.EndDate);
  const lines = (raw.lines || raw.calendarLines || raw.Lines || []).map((row) =>
    mapCalendarLine(row, fiscalYear),
  );
  return {
    id,
    calendarId: id,
    Code:
      raw.calendarCode ||
      raw.code ||
      raw.Code ||
      (id ? "CC-C" + String(id).padStart(2, "0") : ""),
    Description: raw.description || raw.Description || "",
    FiscalYear: fiscalYear,
    StartDate: start,
    EndDate: end,
    "Operating unit": raw.operatingUnit || raw["Operating unit"] || "Head office",
    Closed: !!(raw.isClosed ?? raw.Closed),
    userId: raw.userId || 0,
    lines,
  };
}

export function calendarPayload(calendar, userId) {
  return {
    calendarId: calendar.id || calendar.calendarId || 0,
    description: calendar.Description,
    fiscalYear: String(calendar.FiscalYear || ""),
    startDate: asApiDateTime(calendar.StartDate),
    endDate: asApiDateTime(calendar.EndDate),
    operatingUnit: calendar["Operating unit"] || "Head office",
    isClosed: !!calendar.Closed,
    userId: userId || calendar.userId || 0,
  };
}

export function calendarLinePayload(line) {
  return {
    periodName: line.Period,
    status: line.Status,
    adjusting: !!line.adjusting,
  };
}

export function attachRoleMenus(user, roles = []) {
  if (!user) return user;
  return {
    ...user,
    Roles: (user.Roles || []).map((role) => {
      if (role.Functions?.length) return role;
      const match = roles.find(
        (item) =>
          (role.roleId && item.id === role.roleId) ||
          item.Name?.toLowerCase() === String(role.Role || "").toLowerCase(),
      );
      return {
        ...role,
        application: role.application || match?.Application || "",
        Functions: match?.Forms || [],
        Reports: match?.Reports || role.Reports || [],
      };
    }),
  };
}
