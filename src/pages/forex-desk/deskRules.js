import { dateKey } from "../../staticData/data.js";
import { isBranchBank } from "../../commonFunctions/lists.js";
import { openedOn } from "../../commonFunctions/openedOn.js";
import { sameText } from "../../commonFunctions/text.js";

// A bank the desk may use. GetBank and the desk lists can leave the use out, so
// an unknown use is not held against a bank; a known one has to be Desk.
const isDeskBank = (bank) =>
  !String(bank.Use ?? "").trim() || isBranchBank(bank);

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
// (sBankID). Only a Desk bank can be either. GetForeignBanks says which banks it
// listed through `Foreign`, and a demo session has no such list, so the use
// decides there. A bank whose use is known and is not Desk is never offered,
// whatever an earlier list said: the flag alone let a TT bank through once the
// desk list was merged over by another loader.
export const isForeign = (bank) =>
  bank.Currency !== "UGX" &&
  isDeskBank(bank) &&
  (bank.Foreign ?? isBranchBank(bank));
export const isSettlement = (bank) =>
  isDeskBank(bank) && bank["Settlement account"] === "Yes";

export const isPeriodOpen = (data, date) =>
  (data.Calendar[date.slice(0, 7)] || "Open") === "Open";

// The status tabs of the listing. The empty one shows every ticket.
export const deskStatuses = ["", "Draft", "Posted", "Cancelled"];

// Only a draft can be edited. A posted ticket is in the ledger, so it can be
// viewed and cancelled, not changed.
export const canEditTicket = (record, can) =>
  record.status === "Draft" && can(AREA, "Edit");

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

// A new quote starts without a deal rate: the dealer enters today's, so a sample
// or old rate can never be posted by mistake. The two USD rates start at 0, which
// stands for "not entered".
const newQuote = (currency) => ({
  currency,
  amount: "",
  rate: "",
  usdRate: "0",
  foreignRate: "0",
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
    usdRate: record.currency === "USD" ? "0" : String(record.usdRate || 0),
    foreignRate:
      record.currency === "USD" ? "0" : String(record.foreignRate || 0),
    note: record.note === defaultNote ? "" : record.note || "",
    date: record.date,
  };
}

// Reason the ticket cannot be saved, or "".
export function ticketProblem(date, accounts, data) {
  if (!isPeriodOpen(data, date)) return "This accounting period is not open.";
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
