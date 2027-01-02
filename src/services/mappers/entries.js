import {
  accountIdOf,
  journalStatus,
  journalTypeName,
  mapJournal,
} from "./journals.js";
import { field } from "./shared.js";

// Expenses and loan receipts are journals on the server. An expense debits its
// account lines and credits the bank; a loan receipt does the opposite.
const directionOf = (type) => (type === "Expense" ? 1 : -1);

export const isEntryOf = (raw, type) => {
  const transType = field(raw, "transType");
  return !transType || journalTypeName(transType) === type;
};

// A journal as the transaction the screens show. What the answer leaves out is
// undefined, so mergeEntry can keep the value this browser knows.
export function mapEntry(raw, data, type) {
  const journal = mapJournal(raw, data);
  const direction = directionOf(type);
  const accounts = journal.lines.filter((line) => line.units * direction > 0);
  const bankLine = journal.lines.find((line) => line.units * direction < 0);
  const bank = (data.Banks || []).find(
    (row) =>
      Number(row.accountId) > 0 &&
      Number(row.accountId) === Number(bankLine?.accountId),
  );
  const units = accounts.reduce((sum, line) => sum + Math.abs(line.units), 0);
  const headerAmount = field(raw, "amount", "totalAmount", "totalDebit", "debit");
  const amount = units
    ? units / 100
    : headerAmount === undefined || headerAmount === null || headerAmount === ""
      ? undefined
      : Number(headerAmount);
  return {
    journalId: journal.apiId,
    id: journal.id,
    type,
    date: journal.date,
    note: journal.note,
    transNum: journal.transNum,
    // Keep a missing status empty. mapJournal would otherwise call it Posted.
    status: journalStatus(raw) || undefined,
    amount: Number.isFinite(amount) ? amount : undefined,
    currency:
      accounts[0]?.currency ||
      field(raw, "currency") ||
      bank?.Currency ||
      bankLine?.currency,
    usdRate: accounts[0]?.rate,
    bank: bank?.Name,
    bankAccount: bankLine?.account,
    lines: accounts.length
      ? accounts.map((line) => ({
          account: line.account,
          amount: Math.abs(line.units) / 100,
        }))
      : undefined,
    journalLines: journal.lines,
    // Who last posted or cancelled it, and when, as on a transfer.
    actor: field(raw, "userName", "actor") || "",
    actedOn: field(raw, "updateDate", "actedOn") || "",
  };
}

// The server's values over the ones this browser holds for the same record. The
// number given here is kept, as the server has no field for it.
export function mergeEntry(known, remote) {
  if (!known) return remote;
  const filled = Object.fromEntries(
    Object.entries(remote).filter(
      ([, value]) => value !== "" && value !== null && value !== undefined,
    ),
  );
  // A record without a description is sent with its number instead.
  if (filled.note === known.id) delete filled.note;
  return { ...known, ...filled, id: known.id || remote.id };
}

// Give edited lines the ids of the saved ones, first by account and side, then in
// order. There is no endpoint to delete a line, so one that is left over is set to
// zero.
export function withLineIds(lines, saved, data) {
  const left = saved.filter((line) => line.lineId);
  const take = (index) => (index < 0 ? 0 : left.splice(index, 1)[0].lineId);
  const matched = lines.map((line) => {
    const accountId = line.accountId || accountIdOf(line.account, data);
    const index = left.findIndex(
      (old) =>
        Number(old.accountId) === Number(accountId) &&
        Math.sign(old.units) === Math.sign(line.units),
    );
    return { ...line, accountId, lineId: take(index) };
  });
  const numbered = matched.map((line) =>
    line.lineId ? line : { ...line, lineId: take(left.length ? 0 : -1) },
  );
  const unused = left.map((line) => ({
    ...line,
    units: 0,
    debit: 0,
    credit: 0,
  }));
  return [...numbered, ...unused];
}
