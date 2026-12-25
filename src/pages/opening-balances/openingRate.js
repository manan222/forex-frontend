import { cents, usdCents } from "../../commonFunctions/usd.js";

// Older demo records hold a rate against the shilling instead of units per USD.
// 3,675.5 was the shilling rate per USD they were saved with.
const LEGACY_UGX_PER_USD = 3675.5;

// Units of the record's currency per USD, or "" when it still has to be entered.
export function openingRate(record) {
  if (record.Currency === "USD") return 1;
  if (record.usdRate !== undefined && record.usdRate !== null)
    return record.usdRate;
  return record["Exchange rate"]
    ? +(LEGACY_UGX_PER_USD / record["Exchange rate"]).toFixed(10)
    : "";
}

// Changing the currency clears the rate: one is never filled in silently.
export const changeOpening = (record, key, value) => ({
  ...record,
  [key]: value,
  ...(key === "Currency" ? { usdRate: value === "USD" ? 1 : "" } : {}),
});

// An opening balance must have a rate that gives at least one US cent.
export function openingProblem(amount, rate) {
  const valid =
    rate > 0 &&
    (!amount || usdCents(cents(Math.abs(amount)), rate) > 0);
  return valid
    ? ""
    : "Enter a valid USD conversion rate for this opening balance.";
}
