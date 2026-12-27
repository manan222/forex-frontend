import { postingAccounts } from "../../commonFunctions/chart.js";

// A record belongs to a company or, without one, to a chart account.
export const isCompanyBalance = (record) => record.Company !== undefined;

// Dropdown choices of a demo session, and the accounts offered when the server
// lists no bank. Companies have one choice per currency.
export const listedChoices = (company, data) =>
  company
    ? data.Companies.flatMap(({ Name, Currencies = [] }) =>
        Currencies.map(({ currency }) => ({ name: Name, currency })),
      )
    : postingAccounts(data).map((row) => ({
        name: row.Code,
        label: row.Name,
        currency: data.Banks.find((bank) => bank["GL code"] === row.Code)
          ?.Currency,
      }));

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
