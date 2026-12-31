import { accountLabel } from "../../staticData/data.js";
import {
  AMOUNT_DECIMALS,
  amountText,
  conversion,
  unitsFromUsd,
} from "../../commonFunctions/transfer.js";
import { plainAmount } from "../../components/amount.js";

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
  return result ? amountText(result.exactUsd) : "";
}

// Original currency amount from units per USD and the USD amount.
export function amountFromUsd(rate, usdAmount) {
  const units = unitsFromUsd(rate, usdAmount);
  return units ? amountText(units) : "";
}

const filled = (value) => Number(value) > 0;

const padded = (value) =>
  filled(value) ? Number(value).toFixed(AMOUNT_DECIMALS) : value;

// A saved line as the form shows it: three decimals, and a USD amount.
export function withUsdAmount(line = blankLine) {
  const shown = { ...blankLine, ...line, amount: padded(line.amount) };
  return {
    ...shown,
    usdAmount: padded(line.usdAmount) || usdFromRate(shown),
  };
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
  working: undefined,
});

// Amount, rate and USD amount: any two give the third.
const calculate = {
  amount: (line) => amountFromUsd(line.rate, line.usdAmount),
  rate: (line) => rateFromUsd(line.amount, line.usdAmount),
  usdAmount: usdFromRate,
};
// The figure to work out when `field` is typed. The original amount is kept: the
// rate gives the USD amount and the USD amount gives the rate. Only an empty
// amount is worked out from the other two.
function resultOf(field, line) {
  if (field === "amount")
    return filled(line.rate) ? "usdAmount" : filled(line.usdAmount) && "rate";
  const other = field === "rate" ? "usdAmount" : "rate";
  return filled(line.amount) ? other : filled(line[other]) && "amount";
}

// One of the three was typed. `working` holds the typed field and its result until
// the user leaves the field. Without it the first digit would fill the result, and
// the second digit would find it filled and change another figure instead.
export function withEntered(line, field, typed) {
  if (line.currency === "USD")
    return { ...line, amount: typed, rate: "1", usdAmount: typed };
  // Digits and one point only, as in the amount fields.
  const value = field === "rate" ? plainAmount(typed, 12) : typed;
  // Same number written another way: leaving a field pads 200 to 200.000.
  if (filled(value) && Number(value) === Number(line[field]))
    return { ...line, [field]: value };
  const result =
    line.working?.field === field ? line.working.result : resultOf(field, line);
  const next = { ...line, [field]: value };
  if (!result) return { ...next, working: undefined };
  return {
    ...next,
    [result]: calculate[result](next),
    working: { field, result },
  };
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
    next.credit = { ...next.credit, amount: "", working: undefined };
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
