import { dateKey, rates } from "../../staticData/data.js";
import { openedOn } from "../../commonFunctions/openedOn.js";
import { sameText } from "../../commonFunctions/text.js";
import { crossRate } from "./quote.js";

export const AREA = "Forex desk";

export const sideText = (sell, currency) =>
  "We " + (sell ? "sell " : "buy ") + currency;
export const isSell = (record) => record.type === "Forex sell";

// Banks can share a name, so an account is known by its id. Demo banks have none.
export const bankKey = (bank) => String(bank.id || bank.Name || "");
export const foreignKey = (record) =>
  String(record.bankId || record.bank || "");
export const settlementKey = (record) =>
  String(record.localBankId || record.localBank || foreignKey(record));

// A ticket has a foreign account (fBankID) and a settlement account in shillings
// (sBankID). The server lists each kind; a demo session goes by the bank's Use.
export const isForeign = (bank) =>
  bank.Currency !== "UGX" && (bank.Foreign ?? bank.Use === "Desk");
export const isSettlement = (bank) => bank["Settlement account"] === "Yes";

export const isPeriodOpen = (data, date) =>
  (data.Calendar[date.slice(0, 7)] || "Open") === "Open";

// Drafts need the Edit right. Changing a posted ticket changes the ledger, so
// it needs Post as well. Cancelled tickets stay as they are.
export const canEditTicket = (record, can) =>
  can(AREA, "Edit") &&
  (record.status === "Draft" ||
    (record.status === "Posted" && can(AREA, "Post")));

// The settlement accounts to choose from: those held in UGX, as the server checks
// the currency of sBankID. Not even the account of an old ticket is an exception.
// A demo account can hold several currencies, so there any will do.
export function settlementAccounts(banks, server) {
  const held = banks.filter((bank) => sameText(bank.Currency, "UGX"));
  return held.length || server ? held : banks;
}

// The foreign account of a new ticket: the USD one where there is one.
const defaultForeign = (banks) =>
  banks.find((bank) => bank.Currency === "USD") || banks[0];

// The rates of a new quote. The sample rate can be changed, and the dealer
// enters any that is missing.
const newQuote = (currency) => ({
  currency,
  amount: "",
  rate: rates[currency]?.toFixed(2) || "",
  usdRate: "",
  foreignRate: "",
});

// Choose the foreign account. It sets the currency, and another currency needs
// a new amount and new rates. A saved ticket keeps its currency on its account.
export function changeForeign(values, bank, record) {
  const currency =
    bankKey(bank) === foreignKey(record) ? record.currency : bank.Currency;
  return {
    ...values,
    ...(currency === values.currency ? {} : newQuote(currency)),
    bank: bankKey(bank),
  };
}

// Form values for a new ticket (no id) or a saved one. `banks` are the foreign
// accounts. `bank` and `localBank` hold the keys of the two accounts.
export function initialTicket(record, banks) {
  if (!record.id) {
    const bank = defaultForeign(banks);
    return {
      ...newQuote(bank?.Currency || "USD"),
      sell: false,
      bank: bank ? bankKey(bank) : "",
      localBank: "",
      note: "",
      date: dateKey(),
    };
  }
  const sell = isSell(record);
  // An untouched default narration follows the ticket when its side changes.
  const defaultNote = sideText(sell, record.currency).toUpperCase();
  return {
    sell,
    currency: record.currency,
    bank: foreignKey(record),
    localBank: settlementKey(record),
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
export function ticketProblem(date, record, accounts, data) {
  const dates = record.status === "Posted" ? [date, record.date] : [date];
  if (!dates.every((day) => isPeriodOpen(data, day)))
    return "This accounting period is not open.";
  const early = accounts.find((account) => date < openedOn(account, data));
  if (early)
    return (
      "Choose a date on or after " +
      openedOn(early, data) +
      ", when " +
      early.Name +
      " opened."
    );
  return "";
}
