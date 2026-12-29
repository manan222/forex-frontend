import { transferEntries } from "./transfer.js";
import { isValued, ttEntries } from "./tt.js";
import { ago, dateKey, seed, CASH_ACCOUNT } from "../staticData/data.js";

// Signed integer hundredths. A positive amount is a debit.
import { openedOn } from "./openedOn.js";
import { cents, usdCents, fxValue } from "./usd.js";
export { cents };
export const bankName = (n) => "Bank · " + (n || "Unassigned");
export const clientName = (n) => "Client · " + (n || "Unassigned");
export const desk = (n) => "Desk · " + n;
// The ledger account of a bank, by its Use. A bank no longer listed counts as a
// dealer account, as only those could be on older tickets.
const bankAccount = (data, name) => {
  const use = data.Banks.find((b) => b.Name === name)?.Use;
  return !use || use === "Desk" ? desk(name) : bankName(name);
};
const capital = "Opening equity";
export const scenario = {
  ...seed,

  Banks: seed.Banks.slice(0, 2).map((b, i) => ({
    ...b,
    Currency: i ? "UGX" : "USD",
    "Opening balance": i ? 12000000 : 5000,
    usdRate: i ? 3800 : 1,
    "Opening date": ago(6),
  })),
  Companies: seed.Companies.map((c, i) => ({
    ...c,
    Country: ["Uganda", "Kenya", "Uganda"][i],
    "Credit limit": 10000000 / 3800,
  })),
  "Opening balances": [],
  rows: [
    ["Forex buy", 1000, "USD", 3800, 5],
    ["Forex sell", 400, "USD", 3850, 5],
    [
      "TT payment",
      500,
      "USD",
      3800,
      4,
      {
        mode: "Credit",
        company: "Atlas Motors",
        beneficiary: "Japan Motors",
        fee: 25000,
        status: "Approved",
      },
    ],
    ["Transfer", 200, "USD", 3800, 3, { company: "Apex Trading", fee: 10000 }],
    [
      "Bank transfer",
      300000,
      "UGX",
      1,
      2,
      { bank: "Absa", destination: "Stanbic", fee: 2500 },
    ],
    [
      "Expense",
      80000,
      "UGX",
      1,
      2,
      { bank: "Absa", account: "5-10-01-01-0001 · Office rent" },
    ],
    ["Loan receipt", 2500000, "UGX", 1, 1, { bank: "Absa" }],
    [
      "TT payment",
      250,
      "USD",
      3800,
      0,
      {
        mode: "Cash",
        company: "Nile Exports",
        beneficiary: "Prime Imports",
        fee: 15000,
        status: "Pending",
      },
    ],
  ].map(([type, amount, currency, rate, n, extra], i) => ({
    id: "EX-00" + (i + 1),
    date: ago(n),
    bank: "Stanbic",
    type,
    amount,
    currency,
    rate,
    target: "UGX",
    usdRate: 3800,
    fee: 0,
    status: "Posted",
    ...extra,
  })),
  vouchers: [
    {
      id: "JV-000",
      date: ago(6),
      debit: bankName("Stanbic"),
      credit: capital,
      currency: "USD",
      amount: 2000,
      usdRate: 1,
      note: "Fund the settlement bank",
    },
    {
      id: "JV-001",
      date: ago(6),
      debit: desk("Stanbic"),
      credit: capital,
      currency: "UGX",
      amount: 10000000,
      usdRate: 3800,
      note: "Fund the dealer till",
    },
    {
      id: "JV-002",
      date: ago(1),
      debit: bankName("Absa"),
      credit: clientName("Nile Exports"),
      currency: "UGX",
      amount: 600000,
      usdRate: 3800,
      note: "Client advance",
    },
    {
      id: "JV-003",
      date: dateKey(),
      debit: bankName("Absa"),
      credit: clientName("Atlas Motors"),
      currency: "UGX",
      amount: 500000,
      usdRate: 3800,
      note: "Partial collection",
    },
  ],
};
// An opening balance needs units per USD to enter the USD ledger. The server can
// leave that rate out, and one is never made up.
const canValue = (currency, amount, usdRate) =>
  !+amount ||
  Number.isSafeInteger(
    usdCents(cents(+amount), currency === "USD" ? 1 : usdRate),
  );
const bankValued = (b) => canValue(b.Currency, b["Opening balance"], b.usdRate);
const walletValued = (x) => canValue(x.currency, x.balance, x.usdRate);

// Names of the accounts whose opening balance journal() leaves out.
export const unvaluedOpenings = (data) => [
  ...data.Banks.filter((b) => !bankValued(b)).map((b) => b.Name),
  ...data.Companies.flatMap((c) =>
    (c.Currencies || [])
      .filter((x) => !walletValued(x))
      .map((x) => "(" + x.currency + ") " + c.Name),
  ),
  ...data["Opening balances"]
    .filter((o) => !canValue(o.Currency, o.Debit - o.Credit, o.usdRate))
    .map((o) => (o.Company ? "(" + o.Currency + ") " + o.Company : o.Account)),
];

// References of transactions journal() leaves out: the server returned them
// without a USD rate.
export const unvaluedRows = (data) =>
  data.rows
    .filter((r) =>
      r.type === "TT payment"
        ? r.ttVersion === 2 &&
          ["Funding", "Approved"].includes(r.status) &&
          !isValued(r)
        : isUnvaluedDesk(r),
    )
    .map((r) => r.id);
const isUnvaluedDesk = (r) =>
  !!r.apiId &&
  r.status === "Posted" &&
  ["Forex buy", "Forex sell"].includes(r.type) &&
  !fxValue(r).valid;

// Balances in original currency units, for screens that show no USD. Units do
// not depend on the rate, so 1 stands in for a missing one. The `usd` values
// are meaningless here: never show or post them.
export function unitBalances(data, until) {
  const rated = (valued) => (row) =>
    valued(row) ? row : { ...row, usdRate: 1 };
  const lines = journal({
    ...data,
    Banks: data.Banks.map(rated(bankValued)),
    Companies: data.Companies.map((c) => ({
      ...c,
      Currencies: c.Currencies?.map(rated(walletValued)),
    })),
  });
  return balances(lines.filter((line) => line.date <= until));
}

export function journal(data) {
  const lines = [];
  const chart = (code) => {
    const a = data["Chart of accounts"].find((x) => x.Code === code);
    return a ? code + " · " + a.Name : code;
  };
  function entry(id, date, type, note = "", party = "") {
    return (account, currency, units, rate, usd = usdCents(units, rate)) => {
      if (units === 0 && usd === 0) return;
      if (
        !Number.isSafeInteger(units) ||
        !Number.isSafeInteger(usd) ||
        !Number.isFinite(+rate)
      )
        return;
      lines.push({
        id,
        date,
        type,
        note,
        party,
        account,
        currency,
        units,
        usd,
        rate: currency === "USD" ? 1 : Number(rate),
      });
    };
  }
  function opening(id, date, account, currency, amount, usdRate) {
    // Server banks and companies may omit the opening balance or its date.
    const post = entry(id, date || "", "Opening balance");
    // One record without a rate must not stop every page that reads the ledger.
    if (!amount || !canValue(currency, amount, usdRate)) return;
    const rate = currency === "USD" ? 1 : usdRate;
    const units = cents(amount),
      usd = usdCents(units, rate);
    post(account, currency, units, rate, usd);
    post(capital, "USD", -usd, 1);
  }
  data.Banks.forEach((b) =>
    opening(
      "OB-B-" + b["Bank code"],
      b["Opening date"],
      b.Use === "Desk" ? desk(b.Name) : bankName(b.Name),
      b.Currency,
      +b["Opening balance"],
      b.usdRate,
    ),
  );
  data.Companies.forEach((c) =>
    c.Currencies?.forEach((x) =>
      opening(
        "OB-C-" + c.Code + "-" + x.currency,
        c["Opening date"],
        clientName(c.Name),
        x.currency,
        +x.balance,
        x.usdRate,
      ),
    ),
  );
  // A company's own balance and its record here are the same opening balance.
  const onCompany = (o) =>
    data.Companies.some(
      (c) =>
        c.Name === o.Company &&
        c.Currencies?.some((x) => x.currency === o.Currency && +x.balance),
    );
  data["Opening balances"].forEach((o, i) => {
    if (o.Company && onCompany(o)) return;
    opening(
      "OB-GL-" + (i + 1),
      "",
      o.Company ? clientName(o.Company) : chart(o.Account),
      o.Currency,
      o.Debit - o.Credit,
      o.usdRate,
    );
  });
  for (const v of data.vouchers || []) {
    const add = entry(v.id, v.date, "Voucher", v.note);
    const rate = v.currency === "USD" ? 1 : v.usdRate;
    for (const [account, sign] of [
      [v.debit, 1],
      [v.credit, -1],
    ]) {
      const units = sign * cents(v.amount);
      if (account === capital) add(account, "USD", usdCents(units, rate), 1);
      else add(account, v.currency, units, rate);
    }
  }
  for (const r of data.rows) {
    if (
      ["Bank transfer", "Transfer"].includes(r.type) &&
      (r.debit || r.debits) &&
      r.status === "Posted"
    ) {
      lines.push(...transferEntries(r));
      continue;
    }
    if (
      r.type === "TT payment" &&
      (r.ttVersion === 2 ||
        (r.status === "Pending" &&
          data !== scenario &&
          !r.id.startsWith("EX-")))
    ) {
      lines.push(...ttEntries(r));
      continue;
    }
    if (!["Posted", "Approved", "Pending"].includes(r.status)) continue;
    // One server ticket without a rate must not stop every page.
    if (isUnvaluedDesk(r)) continue;
    const { type, currency: c, bank, date, id } = r;
    const t = r.target || "UGX",
      units = cents(r.amount),
      fee = cents(+r.fee || 0);
    const post = entry(
      id,
      date,
      type,
      r.note,
      ["Transfer", "TT payment"].includes(type) ? r.company : "",
    );
    function split(account, sign, rate, total, convert = (x) => x) {
      let left = total;
      const parts = r.lines?.length ? r.lines : [{ account, amount: r.amount }];
      parts.forEach((line, i) => {
        const amount = cents(line.amount);
        const usd = i === parts.length - 1 ? left : usdCents(amount, rate);
        post(convert(line.account), c, sign * amount, rate, sign * usd);
        left -= usd;
      });
    }
    switch (type) {
      case "Forex buy":
      case "Forex sell": {
        const dir = type === "Forex buy" ? 1 : -1;
        const { usd, settlement, ugxRate, valid } = fxValue(r);
        if (!valid) throw Error("Missing or invalid USD conversion on " + id);
        post(
          bankAccount(data, bank),
          c,
          dir * units,
          ugxRate / r.rate,
          dir * usd,
        );
        // Older tickets hold both currencies on one account.
        const local = bankAccount(data, r.localBank || bank);
        post(local, "UGX", -dir * settlement, ugxRate, -dir * usd);
        break;
      }
      case "Expense":
      case "Loan receipt": {
        const dir = type === "Expense" ? 1 : -1;
        const rate = c === "USD" ? 1 : r.usdRate;
        const usd = usdCents(units, rate);
        split(
          r.account || (dir === 1 ? "Operating expenses" : "Loans payable"),
          dir,
          rate,
          usd,
        );
        post(bankName(bank), c, -dir * units, rate, -dir * usd);
        break;
      }
      // Legacy one-rate trades. Use the deal's own USD leg when available.
      case "TT payment":
      case "Transfer":
      case "Bank transfer": {
        const isBank = type === "Bank transfer";
        const targetRate = t === "USD" ? 1 : c === "USD" ? +r.rate : r.usdRate;
        const rate = c === "USD" ? 1 : targetRate / r.rate;
        const settlement = cents(r.amount * r.rate);
        const usd = c === "USD" ? units : usdCents(settlement, targetRate);
        const fees = usdCents(fee, targetRate);
        if (isBank) {
          split(r.destination || "", 1, rate, usd, (x) =>
            x ? bankName(x) : "Transfers in transit",
          );
          post("Bank charges", t, fee, targetRate, fees);
          post(bankName(bank), t, -settlement - fee, targetRate, -usd - fees);
          break;
        }
        const source =
          type === "Transfer" || !r.mode || r.mode === "Credit"
            ? clientName(r.company)
            : r.mode === "Cash"
              ? chart(CASH_ACCOUNT)
              : bankName(bank);
        post(source, t, settlement + fee, targetRate, usd + fees);
        post("Fee income", t, -fee, targetRate, -fees);
        if (type === "Transfer") split(bank, -1, rate, usd, bankName);
        else {
          const clearing = "TT clearing · " + (r.beneficiary || r.company);
          post(clearing, c, -units, rate, -usd);
          if (r.status === "Approved") {
            const release = entry(
              id,
              r.approvedOn || date,
              "TT settlement",
              r.note,
              r.company,
            );
            release(clearing, c, units, rate, usd);
            release(bankName(bank), c, -units, rate, -usd);
          }
        }
        break;
      }
      default:
        throw Error("Missing ledger mapping for " + type);
    }
  }
  // Opening inventory supersedes earlier movements. Preserve history and
  // explicitly remove its carrying value before applying the opening stock.
  for (const b of data.Banks.filter((b) => b.Use === "Desk" && bankValued(b))) {
    const account = desk(b.Name),
      date = openedOn(b, data);
    if (!date) continue;
    const prior = balances(
      lines.filter((l) => l.account === account && l.date < date),
    );
    const adjust = entry(
      "ADJ-" + b["Bank code"],
      date,
      "Opening reconciliation",
      "Replace prior stock with stated opening balance",
    );
    for (const s of prior) {
      adjust(
        account,
        s.currency,
        -s.units,
        s.usd ? s.units / s.usd : 0,
        -s.usd,
      );
      adjust(capital, "USD", s.usd, 1, s.usd);
    }
  }
  const totals = new Map();
  for (const l of lines) {
    if (
      !Number.isSafeInteger(l.usd) ||
      !Number.isSafeInteger(l.units) ||
      (l.currency === "USD" && l.units !== l.usd)
    )
      throw Error("Invalid USD entry on " + l.id);
    const key = l.id + " · " + l.type;
    totals.set(key, (totals.get(key) || 0) + l.usd);
  }
  for (const [id, total] of totals)
    // Transfers may post with debit and credit that do not match in USD.
    if (total !== 0 && !/ · (Bank transfer|Transfer)$/.test(id))
      throw Error("Unbalanced USD entry on " + id);
  return lines.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.id.localeCompare(b.id, undefined, { numeric: true }),
  );
}
export function balances(lines) {
  const sums = new Map();
  for (const l of lines) {
    const key = l.account + "|" + l.currency;
    const row = sums.get(key) || {
      account: l.account,
      currency: l.currency,
      units: 0,
      usd: 0,
      debit: 0,
      credit: 0,
    };
    row.units += l.units;
    row.usd += l.usd;
    row.debit += Math.max(0, l.usd);
    row.credit += Math.max(0, -l.usd);
    sums.set(key, row);
  }
  return [...sums.values()].sort((a, b) => a.account.localeCompare(b.account));
}
export function category(account, data) {
  const a = data["Chart of accounts"].find((a) =>
    account.startsWith(a.Code + " · "),
  );
  if (a) return a.Nature;
  if (account === capital) return "Equity";
  if (account === "Fee income" || account === "TT exchange income")
    return "Income";
  if (
    ["Operating expenses", "Bank charges", "TT exchange loss"].includes(account)
  )
    return "Expenses";
  if (account.startsWith("TT clearing") || account === "Loans payable")
    return "Liabilities";
  if (account.startsWith("Client · ")) return "Client accounts";
  return "Assets";
}
export function checks(lines, data) {
  const sums = balances(lines),
    refs = new Map();
  for (const l of lines) {
    const k = l.id + " · " + l.type;
    refs.set(k, (refs.get(k) ?? 0) + l.usd);
  }
  const bad = [...refs].filter(([, v]) => v !== 0).map(([k]) => k);
  const over = data.Companies.filter(
    (c) =>
      c["Credit limit"] != null &&
      c["Credit limit"] !== "" &&
      sums
        .filter((s) => s.account === clientName(c.Name))
        .reduce((n, s) => n + Math.max(0, s.usd), 0) > cents(c["Credit limit"]),
  ).map((c) => c.Name);
  const describe = (s) => s.account + " · " + s.currency;
  const negative = sums
    .filter((s) => s.account.startsWith("Desk · ") && s.units < 0)
    .map(describe);
  const reserve = sums
    .filter((s) => s.account.startsWith("TT clearing · ") && s.units > 0)
    .map(describe);
  return [
    ["Unbalanced journal entries", bad],
    ["Clients over their USD credit limit", over],
    ["Negative dealer balances", negative],
    ["Negative TT reserves", reserve],
  ];
}

const inventories = new WeakMap();
export function deskBalance(data, bank, currency) {
  if (!inventories.has(data)) {
    inventories.set(
      data,
      balances(journal(data).filter((l) => l.date <= dateKey())),
    );
  }
  return (
    (inventories
      .get(data)
      .find(
        (s) => s.account === bankAccount(data, bank) && s.currency === currency,
      )?.units || 0) / 100
  );
}
