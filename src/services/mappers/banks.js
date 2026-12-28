import { active, asDate, field, isOn } from "./shared.js";

// The API has no bank code. Until it returns one, the record id makes it.
const bankCode = (raw, id) =>
  raw.bankCode || (id ? "BNK-" + String(id).padStart(3, "0") : "");

// The mark tells this date from one that only the bank form filled in, see
// openedOn.js.
function openingDateOf(raw) {
  const date = asDate(field(raw, "openingDate"));
  return date ? { "Opening date": date, openingDateFromServer: true } : {};
}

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
    // Left out when the answer has no such field, so a listed value is kept.
    ...((raw.settlement ?? null) === null
      ? {}
      : { "Settlement account": isOn(raw.settlement) ? "Yes" : "No" }),
    ...openingDateOf(raw),
    ...(raw.openingBalance !== undefined
      ? { "Opening balance": raw.openingBalance }
      : {}),
    ...(raw.usdRate || raw.currency === "USD"
      ? { usdRate: raw.usdRate || 1 }
      : {}),
  };
}

// A bank from GenericList. Swagger does not describe the answer, so likely names
// are tried and what is absent is left out, to be read elsewhere.
export function mapBankChoice(raw = {}) {
  const status = field(raw, "status", "isActive");
  const settlement = field(raw, "settlement");
  const account = field(raw, "accountId", "glAccountId");
  const accountId = account == null ? undefined : Number(account) || 0;
  const currency = String(
    field(raw, "currencyCode", "currency", "currencyName", "ccy", "curr") ||
      "",
  )
    .trim()
    .toUpperCase();
  const values = {
    id: Number(field(raw, "bankId", "id", "bankMasterId", "value")) || undefined,
    Name: field(
      raw,
      "bankName",
      "name",
      "text",
      "label",
      "accountTitle",
      "bankAccountName",
      "bank",
      "bankDesc",
      "codeDesc",
      "description",
      "title",
    ),
    Currency: /^[A-Z]{3}$/.test(currency) ? currency : undefined,
    accountId,
    "GL code": accountId ? String(accountId) : undefined,
    "Account title": field(raw, "accountTitle"),
    "Account number": field(raw, "accountNumber"),
    "Bank type": field(raw, "bankType"),
    Use: field(raw, "bankUse"),
    Status:
      status === undefined
        ? undefined
        : status === true || status === "true"
          ? "Active"
          : active(status),
    "Settlement account":
      settlement === undefined ? undefined : isOn(settlement) ? "Yes" : "No",
  };
  return {
    ...Object.fromEntries(
      Object.entries(values).filter(
        ([, value]) => value !== undefined && value !== null && value !== "",
      ),
    ),
    ...openingDateOf(raw),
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
    settlement: bank["Settlement account"] === "Yes",
    accountId: Number(bank["GL code"]) || 0,
    displayReport: bank["Display on reports"] || "Yes",
    userId: userId || bank.userId || 0,
  };
}
