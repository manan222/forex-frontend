import { fxValue } from "../../commonFunctions/usd.js";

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
