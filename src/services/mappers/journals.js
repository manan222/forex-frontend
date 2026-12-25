import { asApiDateTime, asDate } from "./shared.js";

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
  for (const row of local) if (!row.apiId && !seen.has(row.id)) next.push(row);
  return next;
}
