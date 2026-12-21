// Signed integer hundredths, quoted as currency units per one US dollar.
export const BASE = "USD";
export const cents = (n) =>
  Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100);
export function usdCents(units, rate) {
  if (!Number.isSafeInteger(units) || !Number.isFinite(+rate) || !(+rate > 0))
    return NaN;
  const [digits, e = 0] = String(+rate).split("e");
  const scale = (digits.split(".")[1]?.length || 0) - Number(e);
  const numerator = BigInt(Math.abs(units)) * 10n ** BigInt(Math.max(scale, 0));
  const denominator =
    BigInt(digits.replace(".", "")) * 10n ** BigInt(Math.max(-scale, 0));
  const result = Number((numerator + denominator / 2n) / denominator);
  return Number.isSafeInteger(result) ? Math.sign(units) * result : NaN;
}
export function fxValue(r) {
  const units = cents(+r.amount);
  const settlement = cents(+r.amount * +r.rate);
  const ugxRate = r.currency === BASE ? +r.rate : +r.usdRate;
  const usd = r.currency === BASE ? units : usdCents(settlement, ugxRate);
  return {
    units,
    settlement,
    ugxRate,
    usd,
    valid:
      [units, settlement, usd].every((n) => Number.isSafeInteger(n) && n > 0) &&
      Number.isFinite(ugxRate) &&
      ugxRate > 0,
  };
}
