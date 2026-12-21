import assert from "node:assert/strict";
import {
  transferAccounts,
  buildTransfer,
  conversion,
} from "../../src/domain/transfer.js";
import { seed, dateKey } from "../../src/demo/data.js";
import { journal } from "../../src/domain/ledger.js";
const accounts = transferAccounts(seed);
const debit = {
  account: "Client · Atlas Motors",
  currency: "AED",
  amount: "3672.50",
  rate: "3.6725",
};
const credit = {
  account: "Client · Apex Trading",
  currency: "UGX",
  amount: "3800000",
  rate: "3800",
};
const create = (d, c) =>
  buildTransfer({ date: dateKey(), debit: d, credit: c }, accounts);
const record = { ...create(debit, credit), id: "DF-99999" };
const lines = journal({ ...seed, rows: [record] }).filter(
  (l) => l.id === record.id,
);
assert.deepEqual(
  lines.map((l) => l.usd),
  [100000, -100000],
);
assert.deepEqual(
  lines.map((l) => l.units),
  [367250, -380000000],
);
assert.equal(lines[0].usd + lines[1].usd, 0);
assert.equal(lines[0].party, "Atlas Motors");
assert.throws(() => create(debit, { ...credit, amount: "3799962" }), /match/);
assert.throws(() => create(debit, debit), /different/);
assert.throws(() => create(debit, { ...credit, rate: "0" }));
assert.throws(() => create(debit, { ...credit, account: "Unknown" }));
assert.equal(conversion({ ...debit, amount: "2.01", rate: "2" }).usd, 101);
assert.equal(conversion({ ...debit, currency: "USD" }), null);
import { buildBankTransfer } from "../../src/domain/transfer.js";
const bankVoucher = {
  date: dateKey(),
  debit: {
    account: "Bank · Stanbic USD",
    currency: "USD",
    rate: "1",
    amount: "10",
  },
  credit: {
    account: "Bank · Absa USD",
    currency: "USD",
    rate: "1",
    amount: "10",
  },
};
const bankJournal = (v) =>
  journal({ ...seed, rows: [{ ...v, id: "BANK" }] }).filter(
    (l) => l.id === "BANK",
  );
const plain = buildBankTransfer(bankVoucher, seed);
assert.deepEqual(
  bankJournal(plain).map((l) => l.usd),
  [1000, -1000],
);
assert.equal(bankJournal({ ...plain, status: "Draft" }).length, 0);
const withFee = buildBankTransfer(
  { ...bankVoucher, expense: { amount: "2" } },
  seed,
);
assert.deepEqual(
  bankJournal(withFee).map((l) => l.usd),
  [1000, -1200, 200],
);
assert.equal(
  bankJournal(withFee).reduce((n, l) => n + l.usd, 0),
  0,
);
assert.throws(() =>
  buildBankTransfer({ ...bankVoucher, credit: bankVoucher.debit }, seed),
);
assert.throws(() =>
  buildBankTransfer(
    {
      ...bankVoucher,
      credit: { ...bankVoucher.credit, account: "Client · Atlas Motors" },
    },
    seed,
  ),
);
assert.throws(() =>
  buildBankTransfer({ ...bankVoucher, expense: { amount: "-1" } }, seed),
);
const fx = buildBankTransfer(
  {
    ...bankVoucher,
    credit: {
      account: "Desk · Absa",
      currency: "EUR",
      amount: "9",
      rate: "0.9",
    },
  },
  seed,
);
assert.deepEqual(
  bankJournal(fx).map((l) => l.units),
  [1000, -900],
);
assert.deepEqual(
  bankJournal(fx).map((l) => l.usd),
  [1000, -1000],
);

const split = {
  date: dateKey(),
  debits: [debit, bankVoucher.debit],
  credits: [credit, bankVoucher.credit],
};
const multi = buildTransfer(split, accounts);
assert.equal(multi.amount, 1010);
assert.deepEqual(
  bankJournal(multi).map((l) => l.usd),
  [100000, 1000, -100000, -1000],
);
assert.deepEqual(
  bankJournal(multi).map((l) => l.units),
  [367250, 1000, -380000000, -1000],
);
for (const side of ["debits", "credits"]) {
  assert.throws(() => buildTransfer({ ...split, [side]: [] }, accounts));
  assert.throws(() =>
    buildTransfer(
      { ...split, [side]: [...split[side], { ...debit, rate: "" }] },
      accounts,
    ),
  );
  assert.throws(
    () =>
      buildTransfer(
        {
          ...split,
          [side]: split[side].map((l, i) =>
            i ? { ...l, amount: "10.01" } : l,
          ),
        },
        accounts,
      ),
    /match/,
  );
  assert.throws(
    () => bankJournal({ ...multi, [side]: multi[side].slice(0, 1) }),
    /match/,
  );
}
assert.equal(
  buildTransfer(
    { ...split, credits: [{ ...bankVoucher.credit, amount: "1010" }] },
    accounts,
  ).amount,
  1010,
);
assert.equal(
  buildTransfer(
    { ...split, debits: [{ ...bankVoucher.debit, amount: "1010" }] },
    accounts,
  ).amount,
  1010,
);
