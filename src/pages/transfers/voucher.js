import { accountLabel } from "../../staticData/data.js";
import { conversion } from "../../commonFunctions/transfer.js";

export const blankLine = { account: "", currency: "", amount: "", rate: "" };
const clientPrefix = "Client · ";
const isClient = (account) => account.startsWith(clientPrefix);

// Client accounts are shown as "(CCY) Name", everything else by its own name.
export const accountTitle = (line) =>
  isClient(line.account)
    ? accountLabel(line.account.slice(clientPrefix.length), line.currency)
    : line.account;

// A client appears once per currency, so picking one also picks the currency.
export const pickerChoices = (accounts) =>
  accounts.flatMap((account) =>
    isClient(account.name)
      ? account.currencies.map((currency) => ({
          ...account,
          display: accountTitle({ account: account.name, currency }),
          selected: currency,
        }))
      : account,
  );

// USD is the base, so its rate is always 1. Other rates are never pre-filled.
export const withCurrency = (currency) => ({
  currency,
  rate: currency === "USD" ? "1" : "",
});

const sameCurrency = (v) =>
  !!v.debit.currency && v.debit.currency === v.credit.currency;

// An interbank transfer in one currency has one amount: the credit side copies
// the debit side and is read-only.
export const isMirrored = (v, bank) => bank && sameCurrency(v);

// Change one line of a voucher and return the new voucher.
export function patchLine(voucher, { bank, side, index, patch }) {
  if (!bank) {
    const key = side + "s";
    return {
      ...voucher,
      [key]: voucher[key].map((line, i) =>
        i === index ? { ...line, ...patch } : line,
      ),
    };
  }
  const next = { ...voucher, [side]: { ...voucher[side], ...patch } };
  // The expense is in the sending bank's currency, so a new bank clears it.
  if (side === "credit" && "account" in patch) next.expense = undefined;
  if (sameCurrency(next))
    next.credit = {
      ...next.credit,
      amount: next.debit.amount,
      rate: next.debit.rate,
    };
  else if (sameCurrency(voucher) && side === "debit")
    next.credit = { ...next.credit, amount: "" };
  return next;
}

// Balance before a line posts: the ledger balance plus any earlier lines of
// this voucher on the same account and currency.
export function openingUnits(balances, lines, index, sign) {
  const line = lines[index];
  const matches = (row) =>
    row.account === line.account && row.currency === line.currency;
  const earlier = lines
    .slice(0, index)
    .filter(matches)
    .reduce((sum, row) => sum + (conversion(row)?.units || 0), 0);
  return (balances.find(matches)?.units || 0) + sign * earlier;
}

// Enter moves to the next field, so a voucher can be typed without a mouse.
export function focusNext(el) {
  const fields = Array.from(
    el.form.querySelectorAll(
      'input:not([readonly]),select,button[type="submit"]',
    ),
  ).filter((field) => !field.disabled);
  const next = fields[fields.indexOf(el) + 1];
  next?.focus();
  if (next?.type === "text") next.select();
}
