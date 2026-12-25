import { postingAccounts } from "../../commonFunctions/chart.js";

// A record belongs to a company or, without one, to a chart account.
export const isCompanyBalance = (record) => record.Company !== undefined;

// Dropdown choices from the company list or the chart of accounts, for when
// GlOpenBalance offers none and for demo sessions.
export const listedChoices = (company, data) =>
  company
    ? data.Companies.map((row) => ({ name: row.Name }))
    : postingAccounts(data).map((row) => ({ name: row.Code, label: row.Name }));

// Returns a message, or "" when the company balance can be saved. The ledger
// keeps one account per company and currency, so a second opening balance for
// it would be counted twice. `others` are the other opening balance records.
export function companyBalanceProblem(record, company, others) {
  const { Company, Currency } = record;
  const onCompany = (company?.Currencies || []).some(
    (row) => row.currency === Currency && Number(row.balance),
  );
  const listed = others.some(
    (row) => row.Company === Company && row.Currency === Currency,
  );
  return onCompany || listed
    ? Company + " already has an opening balance in " + Currency + "."
    : "";
}
