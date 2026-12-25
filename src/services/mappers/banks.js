import { active, asDate, field } from "./shared.js";

// The API has no bank code. Until it returns one, the record id makes it.
const bankCode = (raw, id) =>
  raw.bankCode || (id ? "BNK-" + String(id).padStart(3, "0") : "");

export function mapBank(raw = {}) {
  return {
    id: raw.id || raw.bankId || 0,
    Name: raw.bankName || "",
    "Short name": raw.bankShortName || raw.bankName || "",
    Currency: raw.currency || "USD",
    "Account title": raw.accountTitle || raw.bankName || "",
    "Account number": raw.accountNumber || "",
    "Bank type": raw.bankType || "Bank",
    Use: raw.bankUse || "Transfer",
    Status: active(raw.status),
    "Display on reports": ["No", false].includes(raw.displayReport)
      ? "No"
      : "Yes",
    "Bank code": bankCode(raw, raw.id || raw.bankId),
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

// Swagger does not describe this answer, so the likely names are all tried.
// `value` is the account id: a bank stores it as accountId and "GL code".
export function mapGlAccount(raw = {}) {
  const id = field(raw, "accountId", "glAccountId", "id", "value");
  const code = field(raw, "accountCode", "glCode", "glAccount", "code");
  const name = field(
    raw,
    "accountDesc",
    "accountName",
    "description",
    "name",
    "text",
  );
  return {
    value: id ? String(id) : "",
    label: [code, name].filter(Boolean).join(" · ") || String(id || ""),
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
    accountId: Number(bank["GL code"]) || 0,
    displayReport: bank["Display on reports"] || "Yes",
    userId: userId || bank.userId || 0,
  };
}
