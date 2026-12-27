import { CASH_ACCOUNT, fmt } from "../../staticData/data.js";
import {
  balances,
  category,
  clientName,
} from "../../commonFunctions/ledger.js";
import {
  credit,
  dateLabel,
  debit,
  money,
  signed,
  sum,
  sumCredit,
  sumDebit,
  unique,
} from "./reportFormat.js";
import { REPORT } from "./reportTypes.js";

// Report tables as text. The screen, print, CSV and PDF all use the same
// { header, rows, footer, summary }, so they can never disagree.

export const journalHeader = [
  "Date",
  "Reference",
  "Transaction",
  "Account",
  "Currency",
  "Amount",
  "Units / USD",
  "Debit USD",
  "Credit USD",
  "Client",
  "Narration",
];
export const journalRow = (line) => [
  dateLabel(line.date),
  line.id,
  line.type,
  line.account,
  line.currency,
  money(line.units),
  +Number(line.rate).toFixed(8),
  debit(line.usd),
  credit(line.usd),
  line.party,
  line.note,
];

// Lines of journals read from the server, in the shape of local ledger lines.
// Drafts and cancelled entries are not part of the ledger.
const serverLines = (journals) =>
  journals
    .filter((entry) => !["Draft", "Cancelled"].includes(entry.status))
    .flatMap((entry) =>
      (entry.lines || []).map((line) => ({
        id: entry.id,
        date: entry.date,
        type: entry.type,
        note: entry.note,
        party: "",
        account: line.account,
        currency: line.currency,
        units: line.units,
        usd: line.usd,
        rate: line.rate,
      })),
    );

const isMoneyAccount = (account) =>
  /^(Desk · |Bank · )/.test(account) ||
  account.startsWith(CASH_ACCOUNT + " · ");

// The ledger lines a report covers, before the user's filters.
export function sourceLines(report, lines, journals) {
  if (report === REPORT.journal) {
    const posted = serverLines(journals);
    return posted.length ? posted : lines;
  }
  if (report === REPORT.tt)
    return lines.filter((line) => line.stage === 1 || line.stage === 2);
  if (report === REPORT.banks)
    return lines.filter((line) => isMoneyAccount(line.account));
  return lines;
}

export const countriesOf = (data) =>
  new Map(
    data.Companies.map((company) => [
      clientName(company.Name),
      company.Country || "Unspecified",
    ]),
  );

const matchesSearch = (line, query) =>
  [line.id, line.type, line.account, line.note, line.party]
    .join(" ")
    .toLowerCase()
    .includes(query.toLowerCase());

const ledgerHeader = [
  "Date",
  "Reference",
  "Account",
  "Currency",
  "Movement",
  "Balance",
  "Debit USD",
  "Credit USD",
  "Balance USD",
  "Transaction",
  "Narration",
];
// Column numbers left out by the Display filter.
const hiddenColumns = {
  "USD only": [4, 5],
  "Original currency": [6, 7, 8],
};
// Running balances need every earlier line, also those the filters hide.
function ledgerReport({ entries, visible, display }) {
  const shown = new Set(visible),
    running = new Map(),
    rows = [];
  for (const line of entries) {
    const key = line.account + "|" + line.currency;
    const before = running.get(key) || { units: 0, usd: 0 };
    const after = {
      units: before.units + line.units,
      usd: before.usd + line.usd,
    };
    running.set(key, after);
    if (shown.has(line))
      rows.push([
        dateLabel(line.date),
        line.id,
        line.account,
        line.currency,
        money(line.units),
        signed(after.units),
        debit(line.usd),
        credit(line.usd),
        signed(after.usd),
        line.type,
        line.note,
      ]);
  }
  const hidden = hiddenColumns[display] || [];
  const compact = (row) => row.filter((_, i) => !hidden.includes(i));
  return {
    header: compact(ledgerHeader),
    rows: rows.map(compact),
    summary:
      "Balances include prior entries and are calculated per account and currency.",
  };
}

const trialGroups = [
  "Assets",
  "Client accounts",
  "Liabilities",
  "Equity",
  "Income",
  "Expenses",
];
// Closing balances by account group, each group with a subtotal row first.
function trialReport({ entries, data }) {
  const accounts = balances(entries);
  const rows = trialGroups.flatMap((group) => {
    const members = accounts.filter(
      (row) => category(row.account, data) === group,
    );
    if (!members.length) return [];
    return [
      [group, "", "", "", money(sumDebit(members)), money(sumCredit(members))],
      ...members.map((row) => [
        "↳ " + row.account,
        row.currency,
        row.currency === "USD" ? "—" : signed(row.units),
        row.usd ? fmt(row.units / row.usd, 6) : "—",
        debit(row.usd),
        credit(row.usd),
      ]),
    ];
  });
  return {
    header: [
      "Account",
      "Currency",
      "Foreign balance",
      "Avg. rate",
      "Debit USD",
      "Credit USD",
    ],
    rows,
    footer: [
      "Total",
      "",
      "",
      "",
      money(sumDebit(accounts)),
      money(sumCredit(accounts)),
    ],
    summary:
      "Closing balances by account. Average rate is the net currency units divided by net USD balance.",
    difference: sum(entries, "usd"),
  };
}

// What the bureau owes: credit balances of clients and liability accounts.
function payablesReport({ entries, data, country }) {
  const countries = countriesOf(data);
  const countryOf = (account) => countries.get(account) || "Unspecified";
  const list = balances(entries).filter(
    (row) =>
      row.usd < 0 &&
      (!country || countryOf(row.account) === country) &&
      (countries.has(row.account) ||
        category(row.account, data) === "Liabilities"),
  );
  const total = (rows, key) => money(Math.abs(sum(rows, key)));
  return {
    header: [
      "Party / account",
      "Country",
      "Currency",
      "Outstanding",
      "Value USD",
    ],
    rows: list.map((row) => [
      row.account,
      countryOf(row.account),
      row.currency,
      money(Math.abs(row.units)),
      money(Math.abs(row.usd)),
    ]),
    footer: ["Total", "", "", "", total(list, "usd")],
    // Outstanding total per currency, e.g. "AED 500.00 · USD 1,200.00".
    summary: unique(list.map((row) => row.currency))
      .map(
        (currency) =>
          currency +
          " " +
          total(
            list.filter((row) => row.currency === currency),
            "units",
          ),
      )
      .join("   ·   "),
  };
}

const journalReport = ({ visible }) => ({
  header: journalHeader,
  rows: visible.map(journalRow),
  footer: [
    "Total",
    "",
    "",
    "",
    "",
    "",
    "",
    money(sumDebit(visible)),
    money(sumCredit(visible)),
    "",
    "",
  ],
});

const ttReport = ({ visible }) => ({
  header: [
    "Date",
    "Reference",
    "Stage",
    "Account",
    "Client",
    "Authorised by",
    "Debit USD",
    "Credit USD",
  ],
  rows: visible.map((line) => [
    dateLabel(line.date),
    line.id,
    line.stage === 1 ? "Client debit" : "Funding",
    line.account,
    line.party,
    line.actor,
    debit(line.usd),
    credit(line.usd),
  ]),
  footer: [
    "Total",
    "",
    "",
    "",
    "",
    "",
    money(sumDebit(visible)),
    money(sumCredit(visible)),
  ],
  summary:
    "USD base ledger for two-stage TT payments. Search by payment reference to reconcile both authorisations.",
});

const builders = {
  [REPORT.ledger]: ledgerReport,
  [REPORT.banks]: ledgerReport,
  [REPORT.trial]: trialReport,
  [REPORT.payables]: payablesReport,
  [REPORT.journal]: journalReport,
  [REPORT.tt]: ttReport,
};

// filters: { from, to, account, currency, country, query, display }.
export function buildReport(report, { data, source, filters }) {
  const { from, to, account, currency, query } = filters;
  // Balances count every line up to the end date. `visible` are the lines of
  // the chosen period that also match the search.
  const entries = source.filter(
    (line) =>
      (!to || line.date <= to) &&
      (!account || line.account === account) &&
      (!currency || line.currency === currency),
  );
  const visible = entries.filter(
    (line) =>
      (!from || line.date >= from) && (!query || matchesSearch(line, query)),
  );
  return {
    footer: [],
    summary: "",
    difference: 0,
    ...builders[report]({ ...filters, data, entries, visible }),
  };
}
