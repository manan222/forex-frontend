import { accountLabel } from "../../staticData/data.js";
import { conversion } from "../../commonFunctions/transfer.js";

export const blankLine = {
  account: "",
  currency: "",
  amount: "",
  rate: "",
  usdAmount: "",
};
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

const money = (cents) => (cents / 100).toFixed(2);

// Units per USD from an original amount and a USD amount.
export function rateFromUsd(amount, usdAmount) {
  const units = Number(amount);
  const usd = Number(usdAmount);
  if (!(units > 0 && usd > 0)) return "";
  const rate = units / usd;
  if (!Number.isFinite(rate) || rate <= 0) return "";
  return rate.toFixed(12).replace(/0+$/, "").replace(/\.$/, "");
}

// USD from amount and units per USD. Empty when either value is incomplete.
export function usdFromRate(line) {
  const result = conversion({ ...line, usdAmount: "" });
  return result ? money(result.usd) : "";
}

// Original currency amount from units per USD and the USD amount.
export function amountFromUsd(rate, usdAmount) {
  const units = Number(rate);
  const usd = Number(usdAmount);
  if (!(units > 0 && usd > 0)) return "";
  const amount = usd * units;
  if (!Number.isFinite(amount) || amount <= 0) return "";
  return amount.toFixed(2);
}

const filled = (value) => Number(value) > 0;

// Fill a saved line that has no USD amount yet.
export function withUsdAmount(line = blankLine) {
  if (line.usdAmount) return line;
  const usdAmount = usdFromRate(line);
  return usdAmount ? { ...line, usdAmount } : { ...blankLine, ...line };
}

// Currency chosen on a line. Company and bank accounts keep their own currency.
// Other accounts start in the workspace base currency.
export function currencyOnPick(item, baseCurrency) {
  if (!item) return "";
  if (item.selected) return item.selected;
  if (item.lockedCurrency) {
    const code = item.currency || item.currencies?.[0] || "";
    if (code) return code;
  }
  return baseCurrency || "USD";
}

// USD is the base, so its rate is always 1. Other rates are never pre-filled.
export const withCurrency = (currency, amount = "") => ({
  currency,
  rate: currency === "USD" ? "1" : "",
  usdAmount: currency === "USD" ? amount || "" : "",
});

// Amount typed: keep the rate and refresh USD, or keep USD and refresh the rate.
export function withEnteredAmount(line, amount) {
  const next = { ...line, amount };
  if (line.currency === "USD") return { ...next, rate: "1", usdAmount: amount };
  if (line.rate) {
    const usdAmount = usdFromRate(next);
    return usdAmount ? { ...next, usdAmount } : next;
  }
  if (line.usdAmount) {
    const rate = rateFromUsd(amount, line.usdAmount);
    return rate ? { ...next, rate } : next;
  }
  return next;
}

// Rate typed: with a USD amount, fill the original amount. Otherwise refresh USD
// from the original amount.
export function withEnteredRate(line, rate) {
  const next = { ...line, rate };
  if (filled(line.usdAmount)) {
    const amount = amountFromUsd(rate, line.usdAmount);
    return amount ? { ...next, amount } : next;
  }
  if (!filled(line.amount)) return next;
  const usdAmount = usdFromRate(next);
  return usdAmount ? { ...next, usdAmount } : next;
}

// USD typed: with units per USD, fill the original amount. Otherwise refresh the
// rate from the original amount. A USD line keeps amount and USD the same.
export function withEnteredUsd(line, usdAmount) {
  if (line.currency === "USD")
    return { ...line, amount: usdAmount, rate: "1", usdAmount };
  if (filled(line.rate)) {
    const amount = amountFromUsd(line.rate, usdAmount);
    return { ...line, usdAmount, amount: amount || line.amount };
  }
  const rate = filled(line.amount) ? rateFromUsd(line.amount, usdAmount) : "";
  return { ...line, usdAmount, rate: rate || line.rate };
}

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
  if (sameCurrency(next))
    next.credit = {
      ...next.credit,
      amount: next.debit.amount,
      rate: next.debit.rate,
      usdAmount: next.debit.usdAmount,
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

// The number a transfer shows: `transNum` from the server. Only a transfer kept
// in this browser shows the number made here.
export const transferNumber = (record) =>
  record.apiId ? record.transNum || "—" : record.id;
