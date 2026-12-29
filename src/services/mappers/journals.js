import { asApiDateTime, asDate, asList, field, statusName } from "./shared.js";

// The `transType` of the types the API has its own word for.
export const transTypes = {
  Expense: "Expenses",
  "Loan receipt": "Receipts",
  Transfer: "Transfer",
  "Bank transfer": "Transfer",
};

// The type the screens use for a `transType` of the API.
export function journalTypeName(transType) {
  const text = String(transType || "").trim();
  if (/^expense/i.test(text)) return "Expense";
  if (/^(loan )?receipt/i.test(text)) return "Loan receipt";
  if (/^transfer$/i.test(text)) return "Transfer";
  return text;
}

// Draft, Posted or Cancelled from the journal answer. Empty when the answer
// left the status out, so a listing can keep looking instead of calling it Posted.
export function journalStatus(raw = {}) {
  const value = field(raw, "status", "journalStatus", "transStatus");
  if (value === 0 || value === "0") return "Draft";
  if (value === 1 || value === "1") return "Posted";
  if (value === 2 || value === "2") return "Cancelled";
  const named = statusName(value);
  if (named) return named;
  const posted = field(raw, "isPosted", "posted");
  if (posted === true || posted === "true" || posted === 1 || posted === "1")
    return "Posted";
  if (posted === false || posted === "false" || posted === 0 || posted === "0")
    return "Draft";
  return "";
}

// The id of a ledger account, or 0 when the chart has no such account. Only whole
// names, codes and ids count: a part of a name, such as the 24 in "Store 24",
// would post a client's line to another account.
export function accountIdOf(account, data = {}) {
  const text = String(account || "");
  const chart = data["Chart of accounts"] || [];
  const [code] = text.split(" · ");
  const exact = chart.find((row) => row.Code === code || row.Name === text);
  if (exact?.id) return exact.id;
  // "Bank · Name" and "Desk · Name" are the accounts of a bank.
  const [, bankName] = /^(?:Bank|Desk) · (.+)$/.exec(text) || [];
  if (bankName) {
    const bank = (data.Banks || []).find(
      (row) => String(row.Name || "").toLowerCase() === bankName.toLowerCase(),
    );
    return (
      bank?.accountId || chart.find((row) => row.Name === bankName)?.id || 0
    );
  }
  // "12" is an id, and "Account 12" is how accountNameOf shows one.
  return Number(/^(?:Account )?(\d+)$/.exec(code)?.[1]) || 0;
}

const sameId = (a, b) => Number(a) > 0 && Number(a) === Number(b);

function accountNameOf(accountId, data = {}) {
  const chart = (data["Chart of accounts"] || []).find((row) =>
    sameId(row.id, accountId),
  );
  if (chart) return chart.Code + " · " + chart.Name;
  const bank = (data.Banks || []).find((row) => sameId(row.accountId, accountId));
  if (bank) return (bank.Use === "Desk" ? "Desk · " : "Bank · ") + bank.Name;
  return accountId ? "Account " + accountId : "";
}

export function mapJournalLine(raw = {}, data = {}) {
  const debit = Number(field(raw, "debit")) || 0;
  const credit = Number(field(raw, "credit")) || 0;
  const units = Math.round((debit - credit) * 100);
  const rate = Number(field(raw, "exchangeRate")) || 1;
  const currency = field(raw, "currency") || "USD";
  const accountId = Number(field(raw, "accountId", "glAccountId")) || 0;
  return {
    lineId: field(raw, "lineId", "id") || 0,
    accountId,
    account: accountNameOf(accountId, data),
    currency,
    rate: currency === "USD" ? 1 : rate,
    debit,
    credit,
    units,
    usd: Math.round(units / (currency === "USD" ? 1 : rate || 1)),
    operatingUnit: field(raw, "operatingUnit") || "",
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
  const lines = (asList(raw.lines) || []).map((line) =>
    mapJournalLine(line, data),
  );
  const transNum = field(raw, "transNum", "docNum");
  const apiId = field(raw, "id");
  return {
    apiId,
    id: apiId ? "JV-" + String(apiId).padStart(5, "0") : "",
    type: journalTypeName(field(raw, "transType")) || "Voucher",
    date: asDate(field(raw, "transDate")),
    note: field(raw, "narration") || "",
    transNum: transNum == null || transNum === "" ? undefined : String(transNum),
    status: journalStatus(raw) || "Posted",
    operatingUnit: raw.operatingUnit || "",
    userId: raw.userId || 0,
    lines,
  };
}

export function journalPayload(record, data = {}, userId) {
  return {
    id: record.apiId || 0,
    transType:
      transTypes[record.type] ||
      transTypes[record.transType] ||
      (/^(bank )?transfer$/i.test(String(record.type || record.transType || ""))
        ? "Transfer"
        : record.type || record.transType || "Voucher"),
    transDate: asApiDateTime(record.date),
    narration: record.note || record.narration || "",
    // The document number of an expense or loan receipt. Other journals have none.
    ...(record.transNum === undefined
      ? {}
      : { transNum: String(record.transNum).trim() }),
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
  for (const row of local) if (!row.apiId && !seen.has(row.id)) next.push(row);
  return next;
}
