import assert from "node:assert/strict";
import { seed, upgradeDemo, dateKey, codes } from "../../src/demo/data.js";
import { journal, scenario } from "../../src/domain/ledger.js";
import { fxValue, usdCents } from "../../src/domain/usd.js";
const trade = {
  id: "USD-1",
  currency: "EUR",
  target: "UGX",
  rate: 4200,
  amount: 100,
  type: "Forex buy",
  date: dateKey(),
  status: "Posted",
  bank: "Stanbic",
};
const lines = (r) =>
  journal({ ...seed, rows: [r] }).filter((l) => l.id === r.id);
assert.equal(usdCents(-201, 2), -101);
for (const usdRate of [undefined, "", 0, -1, Infinity]) {
  assert(!fxValue({ ...trade, usdRate }).valid);
  assert.throws(() => lines({ ...trade, usdRate }), /USD/);
}
for (const currency of codes.filter((c) => c !== "UGX")) {
  const out = lines({ ...trade, currency, usdRate: 3750 });
  const gross = currency === "USD" ? 10000 : 11200;
  assert.deepEqual(
    out.map((l) => l.usd),
    [gross, -gross],
  );
  assert.deepEqual(
    out.map((l) => l.units),
    [10000, -42000000],
  );
}
for (const type of ["Expense", "Loan receipt"]) {
  const r = {
    ...trade,
    type,
    amount: 100,
    lines: [
      { account: "A", amount: 25 },
      { account: "B", amount: 75 },
    ],
  };
  assert.throws(() => lines(r), /USD/);
  const result = lines({ ...r, usdRate: 0.8 });
  assert.equal(Math.abs(result[2].usd), 12500);
  assert.equal(
    result.reduce((s, l) => s + l.usd, 0),
    0,
  );
}
const old = {
  Banks: [],
  Companies: [],
  "Opening balances": [],
  rows: [trade],
  vouchers: [],
};
assert.equal(upgradeDemo(old).rows[0].usdRate, 3675.5);
assert.equal(upgradeDemo(old).baseCurrency, "USD");
for (const book of [seed, scenario]) {
  const all = journal(book);
  assert(
    all.every((l) => Number.isSafeInteger(l.usd) && Number.isFinite(l.rate)),
  );
  assert(all.every((l) => l.currency !== "USD" || l.units === l.usd));
  assert(
    all
      .filter((l) => l.account === "Opening equity")
      .every((l) => l.currency === "USD"),
  );
}
console.log(
  "USD conversion, missing rates, journal, legacy upgrade and opening equity passed.",
);
