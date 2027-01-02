import {
  REPORT,
  hasReport,
  reportFromAddress,
} from "../../pages/reports/reportTypes.js";
import { VIEW as V } from "../views.js";

// Which server lists each screen needs before it can show its records. What only
// a transaction form needs is read when the form opens, see trade() in
// useCatalogs.js.
const screens = {
  // TT payments hold a company id. The listing shows its name.
  companyChoices: [V.payments, V.approvals, V.reports],
  companies: [V.companies, V.beneficiaries, V.openingBalances],
  // Desk tickets hold bank ids. The listing shows their names.
  deskBanks: [V.forexDesk],
  banks: [V.banks],
  reportBanks: [V.reports],
  desks: [V.dashboard, V.forexDesk, V.reports],
  payments: [V.dashboard, V.payments, V.approvals, V.reports],
  transfers: [V.dashboard, V.transfers],
  // One list of every type. A record is read in full when it opens.
  transactions: [V.transactions],
  userReports: [V.reports],
  // The ledger behind company balances and reports counts these too.
  openings: [V.openingBalances, V.companies, V.reports],
  users: [V.users],
  roles: [V.roles],
  forms: [V.registeredForms],
  lookups: [V.listsOfValues],
  calendars: [V.calendar],
  chart: [V.chartOfAccounts, V.openingBalances],
  reportChart: [V.reports],
};

// The part of the Reports page that is open. Only the Journal report shows the
// journals of the server. A report this app does not have shows no figures.
const JOURNAL = "journal",
  LEDGER = "ledger",
  MISSING = "missing";
export function partOf(view, path) {
  if (view !== V.reports) return "";
  const report = reportFromAddress(path);
  if (report && !hasReport(report)) return MISSING;
  return report === REPORT.journal ? JOURNAL : LEDGER;
}

export function needsOf(view, part) {
  const needs = Object.fromEntries(
    Object.entries(screens).map(([key, views]) => [
      key,
      views.includes(view) && (part !== MISSING || key === "userReports"),
    ]),
  );
  needs.journals = part === JOURNAL;
  // Currencies, files and beneficiaries cost one request per company each, so
  // ask only for the parts this screen shows.
  needs.companyParts = {
    currencies: view === V.companies,
    files: view === V.companies,
    beneficiaries: view === V.beneficiaries,
  };
  // Lists for dropdowns on the page itself, or in forms that open without a
  // request of their own. Other forms read their lists when they open.
  needs.dropdowns = [
    ...([V.companies, V.beneficiaries, V.forexDesk].includes(view)
      ? ["Currency"]
      : []),
    ...(view === V.beneficiaries ? ["Country", "CountryCurrency"] : []),
    ...(view === V.registeredForms ? ["Yes no", "Status"] : []),
  ];
  // Used when the list exists. A missing list keeps the built-in choices.
  needs.optionalDropdowns = [
    ...(view === V.registeredForms ? ["Application"] : []),
  ];
  // Expenses and loan receipts are journals of one type.
  needs.entryType = {
    [V.expenses]: "Expense",
    [V.loanReceipts]: "Loan receipt",
  }[view];
  // The first level of the chart comes from its own endpoint.
  needs.chartRoots = view === V.chartOfAccounts;
  return needs;
}
