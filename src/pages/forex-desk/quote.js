import { fxValue } from "../../commonFunctions/usd.js";

// Price one desk ticket. The three rates are entered on their own and never change
// each other. The ticket is `valid` as a trade, which is enough for a draft, and
// `ready` to post when its USD rates are entered too. `local` means the amount was
// typed in UGX, so the foreign units come from it, rounded to cents.
export function deskQuote(ticket) {
  const { currency, amount, rate, usdRate, foreignRate, local } = ticket;
  const foreign = local ? Number(amount) / Number(rate) : Number(amount);
  const units = Math.round(foreign * 100) / 100;
  const total = local ? units : units * Number(rate);
  const base = fxValue({ currency, amount: units, rate, usdRate });
  const valid =
    Number(rate) > 0 &&
    units > 0 &&
    Number.isFinite(total) &&
    Number.isSafeInteger(Math.round(units * Number(rate) * 100));
  const rated = currency === "USD" || (usdRate > 0 && foreignRate > 0);
  return {
    units,
    total,
    base,
    valid,
    rated,
    ready: valid && rated && base.valid,
  };
}
