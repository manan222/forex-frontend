import { sameText } from "../../commonFunctions/text.js";
import { dateKey } from "../../staticData/data.js";
import { apiGetAll, getRecord, postRecord, putRecord } from "../api.js";
import {
  mapOpeningAccount,
  mapOpeningBalance,
  mapOpeningCompany,
  OPENING_TYPES,
  openingBalancePayload,
  openingType,
} from "../mappers/openingBalances.js";
import { bankDetails } from "./banks.js";
import { listOtherAccounts } from "./chart.js";
import { readList } from "./shared.js";

// The rows of GetCompanies, from companies that were read from it before.
const openingCompanies = (companies) =>
  companies.flatMap(({ Name, Currencies }) =>
    (Currencies || [])
      .filter((row) => row.currencyId)
      .map((row) => ({ customerId: Number(row.currencyId), name: Name })),
  );

// Every table of the page in one list, one request for each. The company list
// gives the names; without it the ones in the answer are used. Pass `companies`
// when the screen has already read them. A table that fails goes to `onError`,
// so the others still show.
export async function listOpeningBalances(data, onError, companies = null) {
  const choices = companies
    ? openingCompanies(companies)
    : (await readList("GenericList/GetCompanies", () => {})).map(
        mapOpeningCompany,
      );
  const tables = await Promise.allSettled(
    Object.values(OPENING_TYPES).map(async (glType) =>
      (await apiGetAll("GlOpenBalance/GetAll", 25, { glType }))
        .map((row) => mapOpeningBalance(row, data, glType, choices))
        // A server that does not know the type could answer with every record.
        .filter(
          (row) =>
            glType !== OPENING_TYPES.other || openingType(row) === glType,
        ),
    ),
  );
  const failed = tables.filter(({ status }) => status === "rejected");
  const stop = failed.find(({ reason }) => reason.status === 401);
  if (stop || failed.length === tables.length || (failed.length && !onError))
    throw (stop || failed[0]).reason;
  failed.forEach(({ reason }) => onError(reason));
  return tables.flatMap(({ value }) => value || []);
}

// The record to edit. Values its details leave out are kept from the list.
export async function getOpeningBalance(row, data) {
  const remote = await getRecord("GlOpenBalance/GetById/" + row.apiId);
  const filled = Object.fromEntries(
    Object.entries(remote || {}).filter(
      ([, value]) => value !== null && value !== "",
    ),
  );
  const company = row.Company !== undefined;
  const listed = {
    ...openingBalancePayload(row),
    ...(company
      ? { companyName: row.Company }
      : { accountCode: row.Account, accountDesc: row.accountName }),
  };
  return mapOpeningBalance(
    { ...listed, ...filled, id: row.apiId, lineType: listed.lineType },
    data,
    openingType(row),
  );
}

const sameBank = (choice, bank) =>
  (choice.bankId && (bank.id === choice.bankId || bank.bankId === choice.bankId)) ||
  (choice.accountId &&
    bank.accountId &&
    Number(bank.accountId) === Number(choice.accountId)) ||
  sameText(bank.Name, choice.label || choice.name) ||
  sameText(bank["Account title"], choice.label || choice.name);

// The form takes the currency from the bank. When GetBank leaves it out, it comes
// from the banks read before, else from the bank itself.
async function withBankCurrency(choice, banks = []) {
  if (choice.currency) return choice;
  const known = banks.find((bank) => bank.Currency && sameBank(choice, bank));
  if (known) return { ...choice, currency: known.Currency };
  if (!choice.bankId) return choice;
  try {
    const bank = await bankDetails(choice.bankId);
    return bank.Currency ? { ...choice, currency: bank.Currency } : choice;
  } catch (err) {
    if (err.status === 401) throw err;
    return choice; // The form says that the currency is missing.
  }
}

// Currency of the bank chosen on the opening balance form.
export async function currencyOfOpeningBank(choice, data) {
  const filled = await withBankCurrency(choice || {}, data.Banks || []);
  return filled.currency || "";
}

// Accounts of the Others tab: the first ones, or those that match `search`.
export async function listOtherChoices(search) {
  return (await listOtherAccounts({ search })).map((account) => ({
    accountId: account.id,
    name: account.Code,
    label: account.Name,
  }));
}

// What the form's first dropdown offers for one of the OPENING_TYPES.
export async function listOpeningChoices(type, data) {
  if (type === OPENING_TYPES.other) return listOtherChoices();
  const company = type === OPENING_TYPES.company;
  const rows = await readList(
    "GenericList/" + (company ? "GetCompanies" : "GetBank"),
  );
  const map = company ? mapOpeningCompany : mapOpeningAccount;
  const choices = rows
    .map((row) => map(row, data))
    .filter((choice) => choice.name);
  return company
    ? choices
    : Promise.all(
        choices.map((choice) => withBankCurrency(choice, data.Banks)),
      );
}

// The form holds names, the API stores ids. `choices` are the ones offered.
function withIds(record, data, choices) {
  if (record.Company === undefined) {
    const account =
      choices.find((row) => row.name === record.Account)?.accountId ||
      data["Chart of accounts"].find((row) => row.Code === record.Account)?.id;
    // The id on the record belongs to the account it was saved with.
    const unchanged = record.Account === record.savedAccount;
    const accountId = account || (unchanged && record.accountId);
    if (!accountId)
      throw Error("The server gives no ledger account id for this account.");
    return { ...record, accountId };
  }
  // The form takes the ids of a company from the choice itself.
  if (!record.customerId) throw Error("Choose a company from the list.");
  return record;
}

export async function saveOpeningBalance(record, data, choices) {
  // Listed without an id: a second Create would duplicate it.
  if (record.apiId === 0)
    throw Error("The server returned this record without an id to update.");
  const body = openingBalancePayload(withIds(record, data, choices), dateKey());
  return record.apiId
    ? putRecord("GlOpenBalance/UpdateById/" + record.apiId, body)
    : postRecord("GlOpenBalance/Create", body);
}
