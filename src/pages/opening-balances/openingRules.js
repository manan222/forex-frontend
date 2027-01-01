import { postingAccounts } from "../../commonFunctions/chart.js";
import { sameText } from "../../commonFunctions/text.js";
import { OPENING_TYPES } from "../../services/mappers.js";

const bankOfAccount = (row, data) =>
  (data.Banks || []).find(
    (bank) =>
      bank["GL code"] === row.Code ||
      String(bank.accountId || "") === row.Code ||
      sameText(bank.Name, row.Name) ||
      sameText(bank["Account title"], row.Name),
  );

// Dropdown choices of a demo session, and the accounts offered when the server
// lists no bank. Companies have one choice per currency.
export const listedChoices = (type, data) =>
  type === OPENING_TYPES.company
    ? data.Companies.flatMap(({ Name, Currencies = [] }) =>
        Currencies.map(({ currency }) => ({ name: Name, currency })),
      )
    : postingAccounts(data).map((row) => {
        const bank = bankOfAccount(row, data);
        return {
          name: row.Code,
          label: row.Name,
          bankId: bank?.id,
          accountId: bank?.accountId,
          currency: bank?.Currency,
        };
      });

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
