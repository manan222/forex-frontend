import { applications, formApplication, modules } from "../demo/data.js";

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
};

const formUiNames = Object.fromEntries(
  Object.entries(formApiNames).map(([ui, api]) => [api.toLowerCase(), ui]),
);

export const uiFormName = (name) =>
  formUiNames[String(name || "").toLowerCase()] || name;
export const apiFormName = (name) => formApiNames[name] || name;

export function asDate(value) {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);
  if (value.year)
    return value.year + "-" + pad(value.month) + "-" + pad(value.day);
  return "";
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

const active = (value) =>
  value === false || value === "Inactive" || value === "0" ? "Inactive" : "Active";
// This API stores user availability inverted: false is Active, true is Inactive.
const userActive = (value) =>
  value === true || value === "Inactive" || value === "1" ? "Inactive" : "Active";

export function mapUser(raw = {}) {
  const start = asTime(raw.loginStartTime);
  const end = asTime(raw.loginEndTime);
  const roles = (raw.appUserLine || raw.roles || []).map((line) => ({
    Role: line.roleName || line.Role || line.application || "",
    Status: line.status === "Revoked" ? "Revoked" : "Active",
    Assigned: asDate(line.creationDate) || "",
    roleId: line.roleId,
    lineId: line.lineId,
    application: line.application,
  }));
  return {
    id: raw.id,
    Username: raw.userName || raw.username || "",
    "First name": raw.firstName || "",
    "Last name": raw.lastName || "",
    Email: raw.email || "",
    Mobile: raw.mobile || raw.phoneNumber || "",
    From: asDate(raw.dateFrom),
    Until: asDate(raw.dateTo),
    Status: userActive(raw.status),
    Dashboard: raw.dashboard !== false,
    RestrictLogin: !!(raw.loginTime || start || end),
    StartTime: start,
    EndTime: end,
    Sunday: !!raw.sunday,
    Roles: roles.filter((r) => r.Role),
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
    status: user.Status === "Inactive",
    userId: user.userId || user.id || 0,
    appUserLine: (user.Roles || [])
      .filter((r) => r.Role)
      .map((r) => {
        const role = roles.find((x) => x.Name === r.Role);
        return {
          lineId: r.lineId || 0,
          roleId: r.roleId || roles.findIndex((x) => x.Name === r.Role) + 1,
          application: r.application || role?.Application || "",
          creationDate: r.Assigned
            ? new Date(r.Assigned + "T00:00:00").toISOString()
            : new Date().toISOString(),
          status: r.Status || "Active",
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
    userId: user.userId || id,
    appUserLine: body.appUserLine.map((line) => ({ ...line, userId: id })),
  };
}

export function mapBank(raw = {}) {
  const status = active(raw.status);
  const display =
    raw.displayReport === "No" || raw.displayReport === false ? "No" : "Yes";
  return {
    id: raw.id || raw.accountId,
    Name: raw.bankName || "",
    "Short name": raw.bankShortName || raw.bankName || "",
    Currency: raw.currency || "USD",
    "Account title": raw.accountTitle || "",
    "Account number": raw.accountNumber || "",
    "Bank type": raw.bankType || "Bank",
    Use: raw.bankUse || "Transfer",
    Status: status,
    "Display on reports": display,
    "Operating unit": raw.operatingUnit || "Head office",
    "Bank code": raw.bankShortName || raw.accountNumber || raw.bankName || "",
    "GL code": raw.accountId ? String(raw.accountId) : "0000",
    "Opening date": asDate(raw.openingDate) || "",
    "Opening balance": raw.openingBalance ?? 0,
    usdRate: raw.usdRate || (raw.currency === "USD" ? 1 : ""),
    accountId: raw.accountId || 0,
    userId: raw.userId || 0,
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
    userId: raw.userId || 0,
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

export function mergeBanks(local, remote) {
  const next = local.map((bank) => ({ ...bank }));
  for (const bank of remote) {
    const i = next.findIndex(
      (row) =>
        (bank.id && row.id === bank.id) ||
        (bank["Account number"] &&
          row["Account number"] === bank["Account number"]),
    );
    if (i >= 0) next[i] = { ...next[i], ...bank };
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

export function sessionUser(raw, data) {
  const user = mapUser(raw);
  const local = (data.Users || []).find(
    (row) => row.Username.toLowerCase() === user.Username.toLowerCase(),
  );
  const Roles = user.Roles.length
    ? user.Roles
    : local?.Roles?.length
      ? local.Roles
      : (data.Roles || [])
          .filter((role) => role.locked)
          .map((role) => ({
            Role: role.Name,
            Status: "Active",
            Assigned: user.From || "",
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
