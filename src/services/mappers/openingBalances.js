import { asApiDateTime, asDate, field } from "./shared.js";

// `lineType` of the two kinds of record.
const BANK_LINE = "Bank";
const COMPANY_LINE = "Company";

// Swagger does not describe the answer. The names of GlOpenBalanceV are read
// first, then the likely names of the ones it leaves out. Account and company
// names come from the lists in `data`, else from the answer.
export function mapOpeningBalance(raw = {}, data = {}) {
  const byId = (rows, id) => (rows || []).find((row) => id && row.id === id);
  const currency = field(raw, "currency") || "";
  const accountId = Number(field(raw, "accountId")) || 0;
  const customerId = Number(field(raw, "customerId", "companyId")) || 0;
  const id = field(raw, "id", "glOpenBalanceId", "openBalanceId", "glId") || 0;
  const company =
    customerId > 0 || /compan|customer/i.test(field(raw, "lineType") || "");
  const record = {
    id,
    apiId: id,
    accountId,
    customerId,
    lineType: field(raw, "lineType") || "",
    glDate: asDate(field(raw, "glDate")),
    periodName: field(raw, "periodName") || "",
    Currency: currency,
    usdRate:
      Number(field(raw, "exchangeRate")) || (currency === "USD" ? 1 : ""),
    Debit: Number(field(raw, "debit")) || 0,
    Credit: Number(field(raw, "credit")) || 0,
  };
  if (company)
    record.Company =
      byId(data.Companies, customerId)?.Name ||
      field(raw, "customerName", "companyName", "accountName") ||
      "Company " + customerId;
  else {
    record.Account =
      byId(data["Chart of accounts"], accountId)?.Code ||
      field(raw, "accountCode") ||
      String(accountId || "");
    record.accountName =
      field(raw, "accountDesc", "accountName", "bankName") || "";
  }
  return record;
}

// Body of GlOpenBalance/Create and UpdateById. `today` dates a new record.
export function openingBalancePayload(record, today) {
  return {
    glDate: asApiDateTime(record.glDate || today),
    customerId: record.customerId || 0,
    lineType:
      record.lineType ||
      (record.Company === undefined ? BANK_LINE : COMPANY_LINE),
    periodName: record.periodName || null,
    accountId: record.accountId || 0,
    debit: Number(record.Debit) || 0,
    credit: Number(record.Credit) || 0,
    exchangeRate: Number(record.usdRate) || 0,
    currency: record.Currency,
  };
}
