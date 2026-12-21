import assert from "node:assert/strict";
import { seed, dateKey, codes, rates } from "../../src/demo/data.js";
import {
  authorise,
  price,
  cost,
  ttEntries,
  customerCopy,
  beneficiaryDetails,
  remitterNames,
} from "../../src/domain/tt.js";
import { journal } from "../../src/domain/ledger.js";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { bankMatches } from "../../src/services/banks.js";
const pending = {
  id: "TEST-1",
  type: "TT payment",
  ttVersion: 2,
  company: "Atlas Motors",
  sender: "Delta Trading Limited",
  ...beneficiaryDetails(seed.Beneficiaries[0]),
  date: dateKey(),
  currency: "JPY",
  target: "UGX",
  amount: 150000,
  rate: 25,
  fee: 50000,
  internalRate: 3800,
  status: "Pending",
};
const bank = seed.Banks.find((b) => b["Account title"] === pending.sender);
assert.deepEqual(
  remitterNames(
    {
      Banks: [
        bank,
        bank,
        { ...bank, Status: "Inactive", "Account title": "Closed" },
        { ...bank, "Bank type": "Cash", "Account title": "Cash" },
        { ...bank, "Opening date": "2999-01-01", "Account title": "Future" },
      ],
    },
    pending.date,
  ),
  [pending.sender],
);
const funding = { bank: "Stanbic USD", bankRate: 155, bankFee: 12 };
const ledger = (r) =>
  journal({ ...seed, rows: [r] }).filter((l) => l.id === r.id);
assert.equal(ledger(pending).length, 0);
assert.equal(price(pending).total, 380000000);
const one = authorise(pending, pending, seed, "first");
assert.equal(one.status, "Funding");
assert.equal(ledger(one)[0].usd, 100000);
assert.equal(ledger(one)[0].units, 380000000);
assert(!ledger(one).some((l) => l.account.startsWith("Bank ·")));
assert.throws(() =>
  authorise(one, { ...funding, bank: "Absa" }, seed, "second"),
);
assert.throws(() =>
  authorise(
    one,
    funding,
    { ...seed, Calendar: { [dateKey().slice(0, 7)]: "Closed" } },
    "second",
  ),
);
const two = authorise(one, funding, seed, "second");
for (const tt of [pending, one, two]) {
  const details = Object.fromEntries(customerCopy(tt).details);
  assert.equal(details.Sender, pending.sender);
  assert.equal(details["Ordering client"], pending.company);
}
assert.equal(cost(two).total, 97974);
assert.equal(
  ledger(two).find((l) => l.account === "Bank · Stanbic USD").usd,
  -97974,
);
assert.throws(() => authorise(two, funding, seed, "again"));
assert(
  !/Stanbic|3800|979.74|USD|internalRate|bankRate/.test(
    JSON.stringify(customerCopy(two)),
  ),
);
const dirham = authorise(
  { ...pending, target: "AED", amount: 120000, rate: 0.025, fee: 15 },
  { internalRate: 3.6725 },
  seed,
  "first",
);
const [client] = ledger(dirham);
assert.equal(client.currency, "AED");
assert.equal(client.units, 301500);
assert.equal(client.usd, Math.round(301500 / 3.6725));
assert.equal(client.units, 301500);
assert.equal(client.rate, 3.6725);
assert.deepEqual(customerCopy(dirham).highlights, [
  ["Customer debit", "AED 3,015.00"],
  ["Exchange rate", "1 JPY = 0.025 AED"],
  ["Beneficiary receives", "JPY 120,000.00"],
]);
assert.throws(() =>
  authorise({ ...pending, target: "XYZ" }, pending, seed, "first"),
);
for (const target of codes)
  for (const currency of ["JPY", "USD", "CNY", "HKD"]) {
    const record = {
      ...pending,
      target,
      currency,
      rate: target === currency ? 1 : rates[currency] / rates[target],
      internalRate: rates.USD / rates[target],
    };
    const approved = authorise(
      authorise(record, record, seed, "one"),
      funding,
      seed,
      "two",
    );
    for (const stage of [1, 2]) {
      const sum = ttEntries(approved)
        .filter((l) => l.stage === stage)
        .reduce((n, l) => n + l.usd, 0);
      assert.equal(sum, 0);
    }
  }
const directory = JSON.parse(
  gunzipSync(readFileSync("public/bic/branches.gz")),
);
assert.deepEqual(bankMatches(directory, "JP", ""), []);
assert.equal(bankMatches(directory, "JP", "BOTKJPJT")[0].SWIFT, "BOTKJPJTXXX");
assert.equal(bankMatches(directory, "CN", "BOTKJPJT").length, 0);
for (const [country, q] of [
  ["JP", "botk"],
  ["CN", "bank of china"],
  ["HK", "HSBCHK"],
])
  assert(bankMatches(directory, country, q).length);
console.log(
  "TT client debit, bank funding, currency reconciliation and receipt privacy passed.",
);
