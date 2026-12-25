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

export const reportCards = [
  {
    name: REPORT.ledger,
    Icon: BookOpen,
    about:
      "Trace account movements and running balances by reference, date and currency.",
  },
  {
    name: REPORT.trial,
    Icon: Scale,
    about:
      "Compare debit and credit balances by account group, with foreign amounts and effective rates.",
  },
  {
    name: REPORT.receivables,
    Icon: ArrowDownLeft,
    about:
      "Filter unpaid debits by age and download individual or bulk client statements.",
  },
  {
    name: REPORT.payables,
    Icon: ArrowUpRight,
    about:
      "Review client advances, pending TT settlements and outstanding loans.",
  },
  {
    name: REPORT.journal,
    Icon: NotebookTabs,
    about:
      "Inspect both sides of each transaction, including opening entries and vouchers.",
  },
  {
    name: REPORT.banks,
    Icon: Landmark,
    about: "Reconcile bank, cash and dealer accounts across currencies.",
  },
  {
    name: REPORT.tt,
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

// Two reports can be opened by link. The others keep the page's own address.
const paths = { [REPORT.receivables]: "/receivables", [REPORT.tt]: "/tt" };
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
  Object.keys(paths).find((report) => path.endsWith(paths[report])) || null;
