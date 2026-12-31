import { sameText } from "../../commonFunctions/text.js";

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

// Categories of the listing.
const LEDGERS = "Ledgers and journals";
const BALANCES = "Balances and ageing";

export const reportDetails = [
  {
    name: REPORT.ledger,
    category: LEDGERS,
    about:
      "Trace account movements and running balances by reference, date and currency.",
  },
  {
    name: REPORT.trial,
    category: BALANCES,
    about:
      "Compare debit and credit balances by account group, with foreign amounts and effective rates.",
  },
  {
    name: REPORT.receivables,
    category: BALANCES,
    about:
      "Filter unpaid debits by age and download individual or bulk client statements.",
  },
  {
    name: REPORT.payables,
    category: BALANCES,
    about:
      "Review client advances, pending TT settlements and outstanding loans.",
  },
  {
    name: REPORT.journal,
    category: LEDGERS,
    about:
      "Inspect both sides of each transaction, including opening entries and vouchers.",
  },
  {
    name: REPORT.banks,
    category: LEDGERS,
    about: "Reconcile bank, cash and dealer accounts across currencies.",
  },
  {
    name: REPORT.tt,
    category: LEDGERS,
    about:
      "Review client debits, clearing, bank costs and exchange differences across both authorisations.",
  },
];

// False for a report the server lists but this app does not have.
export const hasReport = (name) =>
  reportDetails.some((report) => report.name === name);

// The listing, and the page that shows the report named in `reportName`, e.g.
// /reports/view?reportName=General%20ledger.
export const REPORTS_PATH = "/reports";
export const REPORT_VIEW_PATH = "/reports/view";
export const reportAddress = (name) =>
  REPORT_VIEW_PATH + "?reportName=" + encodeURIComponent(name);

// The report an address asks for, or null for the listing. A name this app does
// not have is returned as it is.
export function reportFromAddress(address) {
  const [path, query] = address.split("?");
  if (path.replace(/\/+$/, "") !== REPORT_VIEW_PATH) return null;
  const asked = new URLSearchParams(query).get("reportName");
  if (!asked) return null;
  const known = reportDetails.find(({ name }) => sameText(name, asked));
  return known ? known.name : asked;
}
