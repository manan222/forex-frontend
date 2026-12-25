import { fxValue } from "../../commonFunctions/usd.js";

const rounded = (n, digits) => String(Number(n.toPrecision(digits)));

// Units of the traded currency per USD, from the other two rates.
export const crossRate = (usdRate, rate) =>
  usdRate > 0 && rate > 0 ? rounded(usdRate / rate, 8) : "";

// Change one rate of a ticket and keep the three in step, here for EUR:
//   rate (UGX/EUR) = usdRate (UGX/USD) / foreignRate (EUR/USD)
// The two USD rates give the deal rate. Typing the deal rate itself moves
// EUR/USD instead, so the ticket always has one USD value.
export function changeRate(values, key, value) {
  const next = { ...values, [key]: value };
  if (next.currency === "USD") return next;
  const { rate, usdRate, foreignRate } = next;
  if (key === "rate")
    return { ...next, foreignRate: crossRate(usdRate, rate) || foreignRate };
  if (usdRate > 0 && foreignRate > 0)
    next.rate = rounded(usdRate / foreignRate, 10);
  return next;
}

// Price one desk ticket. `local` means the amount was typed in UGX, so the
// foreign units come from it, rounded to cents.
export function deskQuote({ currency, amount, rate, usdRate, local }) {
  const foreign = local ? Number(amount) / Number(rate) : Number(amount);
  const units = Math.round(foreign * 100) / 100;
  const total = local ? units : units * Number(rate);
  const base = fxValue({ currency, amount: units, rate, usdRate });
  const valid =
    Number(rate) > 0 &&
    units > 0 &&
    Number.isFinite(total) &&
    Number.isSafeInteger(Math.round(units * Number(rate) * 100));
  return { units, total, base, valid, ready: valid && base.valid };
}
