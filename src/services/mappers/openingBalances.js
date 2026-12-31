import { mapBankChoice } from "./banks.js";
import { asApiDateTime, asDate, field } from "./shared.js";

// The kinds of record: `glType` in GetAll and `lineType` in the body.
export const OPENING_TYPES = {
  bank: "Bank",
  company: "Company",
  other: "Others",
};

// The kind of a record. A company balance has a Company field. The other two hold
// a ledger account and differ in their `lineType`.
export function openingType(record) {
  if (record.Company !== undefined) return OPENING_TYPES.company;
  return /^other/i.test(record.lineType || "")
    ? OPENING_TYPES.other
    : OPENING_TYPES.bank;
}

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

// `companies` are the choices of GetCompanies, whose ids `customerId` holds.
export function mapOpeningBalance(raw = {}, data = {}, type, companies = []) {
  const currency = field(raw, "currency") || "";
  const accountId = numberOf(raw, "accountId");
  const customerId = numberOf(raw, "customerId", "companyId");
  const company = companies.find((row) => row.customerId === customerId);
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
            field(raw, "companyName") ||
            company?.name ||
            field(raw, "accountName", "customerName") ||
            "Company " + customerId,
        }
      : {
          Account: accountCode(raw, data, accountId),
          savedAccount: accountCode(raw, data, accountId),
          accountName: accountName(raw),
        }),
  };
}

// A bank from GenericList/GetBank, known by the code of its ledger account. A
// plain `id` could be the bank's own, so it is never taken for the account's.
export const mapOpeningAccount = (raw, data) => {
  const accountId = numberOf(raw, "accountId", "glAccountId");
  const bank =
    field(raw, "bankName", "accountTitle", "name", "text", "description") ||
    accountName(raw);
  const currency = mapBankChoice(raw).Currency || "";
  const bankId = numberOf(raw, "bankId", "id", "value");
  return accountId
    ? {
        bankId,
        accountId,
        name: accountCode(raw, data, accountId),
        label: bank,
        currency,
      }
    : { bankId, accountId, name: bank, currency };
};

// A company from GenericList/GetCompanies: { currencyId, accountName,
// currencyName }. A company has one row, and one choice, per currency.
export const mapOpeningCompany = (raw) => ({
  customerId: numberOf(raw, "currencyId"),
  accountId: numberOf(raw, "accountId"),
  name: field(raw, "accountName") || "",
  currency: field(raw, "currencyName") || "",
});

// Body of GlOpenBalance/Create and UpdateById. `today` dates a new record.
export function openingBalancePayload(record, today) {
  return {
    glDate: asApiDateTime(record.glDate || today),
    customerId: record.customerId || 0,
    lineType: record.lineType || openingType(record),
    periodName: record.periodName || null,
    accountId: record.accountId || 0,
    debit: Number(record.Debit) || 0,
    credit: Number(record.Credit) || 0,
    exchangeRate: Number(record.usdRate) || 0,
    currency: record.Currency,
  };
}
