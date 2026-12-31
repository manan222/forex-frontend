import { applications, formApplication } from "../../staticData/data.js";
import { active, field } from "./shared.js";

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
  "Opening balances": "GlOpenBalance",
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
  openingbalance: "Opening balances",
  "list of value": "Lists of values",
  "list of values": "Lists of values",
  "loan receipt": "Loan receipts",
  "register forms": "Registered forms",
  "registered form": "Registered forms",
  approval: "Approvals",
  transfer: "Transfers",
  report: "Reports",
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

export function mapForm(raw = {}) {
  const apiName = raw.name || "";
  const Type = raw.formType === "Report" ? "Report" : "Form";
  // Only screens have a name of their own in this app.
  const Name = Type === "Form" ? uiFormName(apiName) : apiName;
  return {
    id: raw.id,
    Type,
    Name,
    apiName,
    Prompt: raw.prompt || Name,
    // The name users see for a report.
    Display:
      field(raw, "reportDisplayName", "displayName") || raw.prompt || Name,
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
    name:
      form.apiName ||
      (form.Type === "Report" ? form.Name : apiFormName(form.Name)),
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
