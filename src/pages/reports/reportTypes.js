import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Landmark,
  NotebookTabs,
  Scale,
} from "lucide-react";

// Registered report names. Role grants use these exact names.
export const REPORT = {
  ledger: "General ledger",
  trial: "Trial balance",
  receivables: "Receivables",
  payables: "Payables",
  journal: "Journal",
  banks: "Bank & dealer ledgers",
  tt: "TT ledger · USD",
};

// Headings of the overview, in order.
const LEDGERS = "Ledgers and journals";
const BALANCES = "Balances and ageing";
export const reportGroups = [LEDGERS, BALANCES];

export const reportCards = [
  {
    name: REPORT.ledger,
    group: LEDGERS,
    Icon: BookOpen,
    about:
      "Trace account movements and running balances by reference, date and currency.",
  },
  {
    name: REPORT.trial,
    group: BALANCES,
    Icon: Scale,
    about:
      "Compare debit and credit balances by account group, with foreign amounts and effective rates.",
  },
  {
    name: REPORT.receivables,
    group: BALANCES,
    Icon: ArrowDownLeft,
    about:
      "Filter unpaid debits by age and download individual or bulk client statements.",
  },
  {
    name: REPORT.payables,
    group: BALANCES,
    Icon: ArrowUpRight,
    about:
      "Review client advances, pending TT settlements and outstanding loans.",
  },
  {
    name: REPORT.journal,
    group: LEDGERS,
    Icon: NotebookTabs,
    about:
      "Inspect both sides of each transaction, including opening entries and vouchers.",
  },
  {
    name: REPORT.banks,
    group: LEDGERS,
    Icon: Landmark,
    about: "Reconcile bank, cash and dealer accounts across currencies.",
  },
  {
    name: REPORT.tt,
    group: LEDGERS,
    Icon: Landmark,
    about:
      "Review client debits, clearing, bank costs and exchange differences across both authorisations.",
  },
];

// The books a report can read: this workspace, or one of two fixed examples.
export const books = [
  { name: "Workspace", path: "/reports" },
  { name: "Worked example", path: "/reports/example" },
  { name: "Ageing example", path: "/reports/ageing" },
];

// Each report has its own address, so View can open it in a new tab.
const paths = {
  [REPORT.ledger]: "/ledger",
  [REPORT.trial]: "/trial-balance",
  [REPORT.receivables]: "/receivables",
  [REPORT.payables]: "/payables",
  [REPORT.journal]: "/journal",
  [REPORT.banks]: "/bank-dealer-ledgers",
  [REPORT.tt]: "/tt",
};
// False for a report the server lists but this app does not have.
export const hasReport = (name) => !!paths[name];
export const reportPath = (book, report) =>
  books[book].path + (paths[report] || "");

// Every address of the Reports page.
export const reportPaths = books.flatMap((book) =>
  ["", ...Object.values(paths)].map((path) => book.path + path),
);

export function bookFromPath(path) {
  if (path.includes("/ageing")) return 2;
  return path.includes("/example") ? 1 : 0;
}
export const reportFromPath = (path) =>
  Object.keys(paths)
    .sort((a, b) => paths[b].length - paths[a].length)
    .find((report) => path.endsWith(paths[report])) || null;
