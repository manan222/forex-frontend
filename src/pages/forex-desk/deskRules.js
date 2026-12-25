import { dateKey, rates } from "../../staticData/data.js";
import { crossRate } from "./quote.js";

export const AREA = "Forex desk";

export const sideText = (sell, currency) =>
  "We " + (sell ? "sell " : "buy ") + currency;
export const isSell = (record) => record.type === "Forex sell";

export const isPeriodOpen = (data, date) =>
  (data.Calendar[date.slice(0, 7)] || "Open") === "Open";

// Drafts need the Edit right. Changing a posted ticket changes the ledger, so
// it needs Post as well. Cancelled tickets stay as they are.
export const canEditTicket = (record, can) =>
  can(AREA, "Edit") &&
  (record.status === "Draft" ||
    (record.status === "Posted" && can(AREA, "Post")));

// Form values for a new ticket (no id) or a saved one.
export function initialTicket(record) {
  if (!record.id)
    return {
      sell: false,
      currency: "USD",
      bank: "",
      amount: "",
      rate: rates.USD.toFixed(2),
      usdRate: "",
      foreignRate: "",
      note: "",
      date: dateKey(),
    };
  const sell = isSell(record);
  // An untouched default narration follows the ticket when its side changes.
  const defaultNote = sideText(sell, record.currency).toUpperCase();
  return {
    sell,
    currency: record.currency,
    bank: record.bank,
    amount: String(record.amount),
    rate: String(record.rate),
    usdRate: record.currency === "USD" ? "" : String(record.usdRate || ""),
    foreignRate:
      record.currency === "USD" ? "" : crossRate(record.usdRate, record.rate),
    note: record.note === defaultNote ? "" : record.note || "",
    date: record.date,
  };
}

// Reason the ticket cannot be saved, or "".
export function ticketProblem(date, record, account, data) {
  const dates = record.status === "Posted" ? [date, record.date] : [date];
  if (!dates.every((day) => isPeriodOpen(data, day)))
    return "This accounting period is not open.";
  if (account["Opening date"] && date < account["Opening date"])
    return "Choose a date on or after this account opened.";
  return "";
}
