const num = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
};

const rateOf = (line) =>
  num(line.exchangeRate || line.rate) || (line.currency === "USD" ? 1 : 0);

// Debit and credit hold the base-currency units. Foreign debit and credit hold
// the original currency. Amount in that currency is the side amount times the
// exchange rate. Amount in USD is the foreign amount divided by that rate.
export function viewLineAmounts(line = {}, side, baseCurrency = "USD") {
  const rate = rateOf(line);
  const baseUnits = side === "debit" ? num(line.debit) : num(line.credit);
  const foreign =
    side === "debit" ? num(line.foreignDebit) : num(line.foreignCredit);
  const original = String(line.currency || baseCurrency).toUpperCase();
  const inCurrency =
    baseUnits > 0 && rate > 0 ? baseUnits * rate : foreign || num(line.amount);
  const inUsd =
    foreign > 0 && rate > 0
      ? foreign / rate
      : baseUnits ||
        (num(line.amount) > 0 && rate > 0 ? num(line.amount) / rate : 0);
  return { original, inCurrency, inUsd, rate };
}

const thousandths = (amount) => Math.round(num(amount) * 1000);

// USD total of one side, in thousandths.
export function viewSideUsd(list, side) {
  return (list || [])
    .filter(Boolean)
    .reduce(
      (sum, line) => sum + thousandths(viewLineAmounts(line, side).inUsd),
      0,
    );
}
