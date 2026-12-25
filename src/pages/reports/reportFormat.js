import { day, fmt } from "../../staticData/data.js";

// Ledger lines hold signed cents: positive is debit, negative is credit.
export const money = (cents) => fmt(cents / 100);
export const debit = (cents) => (cents > 0 ? money(cents) : "—");
export const credit = (cents) => debit(-cents);
export const signed = (cents) =>
  money(Math.abs(cents)) + (cents > 0 ? " Dr" : cents < 0 ? " Cr" : "");

export const sum = (rows, key) => rows.reduce((n, row) => n + row[key], 0);
export const sumDebit = (rows) =>
  rows.reduce((n, row) => n + Math.max(0, row.usd), 0);
export const sumCredit = (rows) =>
  rows.reduce((n, row) => n + Math.max(0, -row.usd), 0);

export const unique = (list) => [...new Set(list)].sort();
export const dateLabel = (date) => (date ? day(date) : "Opening");
