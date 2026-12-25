import { asApiDateTime, asDate, field } from "./shared.js";

// The two kinds of record: `glType` in GetAll and `lineType` in the body.
export const OPENING_TYPES = { bank: "Bank", company: "Company" };

const byId = (rows, id) => (rows || []).find((row) => id && row.id === id);
const numberOf = (raw, ...names) => Number(field(raw, ...names)) || 0;

// Swagger does not describe the answers. The names of GlOpenBalanceV are read
// first, then the likely names of the ones it leaves out. Account and company
// names come from the lists in `data`, else from the answer.
const accountCode = (raw, data, accountId) =>
  byId(data["Chart of accounts"], accountId)?.Code ||
  field(raw, "accountCode") ||
  String(accountId || "");
const accountName = (raw) =>
  field(raw, "accountDesc", "accountName", "accountTitle", "bankName") || "";
const companyName = (raw, data, customerId) =>
  byId(data.Companies, customerId)?.Name ||
  field(raw, "companyName", "accountName", "customerName") ||
  "";

export function mapOpeningBalance(raw = {}, data = {}, type) {
  const currency = field(raw, "currency") || "";
  const accountId = numberOf(raw, "accountId");
  const customerId = numberOf(raw, "customerId", "companyId");
  const id = field(raw, "id", "glOpenBalanceId", "openBalanceId", "glId") || 0;
  return {
    id,
    apiId: id,
    accountId,
    customerId,
    lineType: field(raw, "lineType") || type,
    glDate: asDate(field(raw, "glDate")),
    periodName: field(raw, "periodName") || "",
    Currency: currency,
    usdRate: numberOf(raw, "exchangeRate") || (currency === "USD" ? 1 : ""),
    Debit: numberOf(raw, "debit"),
    Credit: numberOf(raw, "credit"),
    ...(type === OPENING_TYPES.company
      ? {
          Company:
            companyName(raw, data, customerId) || "Company " + customerId,
        }
      : {
          Account: accountCode(raw, data, accountId),
          accountName: accountName(raw),
        }),
  };
}

// An account from GetBank, for the Cash & Bank dropdown. A row without an
// account id is no use: a plain `id` there could be the bank's.
export const mapOpeningAccount = (raw, data) => {
  const accountId = numberOf(raw, "accountId", "glAccountId");
  return {
    accountId,
    name: accountId ? accountCode(raw, data, accountId) : "",
    label: accountName(raw),
  };
};

// A company from GetCompanies. It can be listed once per currency.
export const mapOpeningCompany = (raw, data) => {
  const customerId = numberOf(raw, "customerId", "companyId", "id");
  return {
    customerId,
    accountId: numberOf(raw, "accountId", "glAccountId"),
    currency: field(raw, "currency", "currencyName") || "",
    name: customerId ? companyName(raw, data, customerId) : "",
  };
};

// Body of GlOpenBalance/Create and UpdateById. `today` dates a new record.
export function openingBalancePayload(record, today) {
  return {
    glDate: asApiDateTime(record.glDate || today),
    customerId: record.customerId || 0,
    lineType:
      record.lineType ||
      (record.Company === undefined
        ? OPENING_TYPES.bank
        : OPENING_TYPES.company),
    periodName: record.periodName || null,
    accountId: record.accountId || 0,
    debit: Number(record.Debit) || 0,
    credit: Number(record.Credit) || 0,
    exchangeRate: Number(record.usdRate) || 0,
    currency: record.Currency,
  };
}
