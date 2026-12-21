import assert from "node:assert/strict";
import { seed } from "../../src/demo/data.js";
import { balances, checks, journal, scenario } from "../../src/domain/ledger.js";
const lines = journal(scenario);
for (const data of [seed, scenario]) {
  const entries = journal(data);
  assert.equal(
    entries.reduce((n, l) => n + l.usd, 0),
    0,
  );
  assert.deepEqual(checks(entries, data)[0][1], []);
}
assert(checks(lines, scenario).every(([, errors]) => !errors.length));
const limited = structuredClone(scenario);
limited.Companies[1]["Credit limit"] = 374.99;
assert.deepEqual(checks(lines, limited)[1][1], ["Atlas Motors"]);
const sums = balances(lines);
const net = (a) =>
  sums.filter((s) => s.account === a).reduce((n, l) => n + l.usd, 0) / 100;
assert.equal(net("Client · Atlas Motors"), 375);
assert.equal(net("Client · Nile Exports"), -157.89);
assert.equal(net("Client · Apex Trading"), 202.63);
assert.equal(net("TT clearing · Japan Motors"), 0);
assert.equal(net("TT clearing · Prime Imports"), -250);
assert.equal(net("Fee income"), -13.16);
assert.equal(net("Loans payable"), -657.89);
assert(!journal(seed).some((l) => l.id === seed.rows[4].id));
console.log("Checked journal balance, client limits, settlement and fees.");
import { deskBalance } from "../../src/domain/ledger.js";
assert.equal(deskBalance(scenario, "Stanbic", "USD"), 5600);
assert.equal(deskBalance(scenario, "Stanbic", "UGX"), 7740000);
const bank = seed.Banks[0];
const current = seed.rows.filter(
  (r) =>
    r.bank === bank.Name &&
    r.date >= bank["Opening date"] &&
    r.type.startsWith("Forex") &&
    r.status === "Posted",
);
assert.equal(
  deskBalance(seed, bank.Name, "UGX"),
  Math.round(
    current.reduce(
      (n, r) => n + r.amount * r.rate * (r.type === "Forex buy" ? -1 : 1),
      0,
    ) * 100,
  ) / 100,
);
import { ageingBook, bandIndex, statements } from "../../src/domain/ageing.js";
import { ago, dateKey } from "../../src/demo/data.js";
assert.deepEqual(
  [0, 6, 7, 13, 14, 29, 30, 55].map(bandIndex),
  [0, 0, 1, 1, 2, 2, 3, 3],
);
const ledger = journal(ageingBook);
assert.deepEqual(checks(ledger, ageingBook)[0][1], []);
const clients = statements(ageingBook.Companies, ledger, ago(29), dateKey());
const victoria = clients.find((c) => c.name === "Victoria Logistics")
  .accounts[0];
assert.equal(victoria.opening, 520000000);
assert.deepEqual(victoria.buckets, [25000, 0, 31579, 89474]);
for (const c of clients)
  for (const a of c.accounts) {
    assert.equal(
      a.buckets.reduce((n, x) => n + x, 0),
      Math.max(a.usd, 0),
    );
    assert.equal(
      a.original.reduce((n, x) => n + x, 0),
      Math.max(a.balance, 0),
    );
    assert.equal(
      a.movements.reduce((n, x) => n + x.units, a.opening),
      a.balance,
    );
  }
