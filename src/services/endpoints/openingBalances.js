import { dateKey } from "../../staticData/data.js";
import { apiGetAll, getRecord, postRecord, putRecord } from "../api.js";
import {
  mapOpeningAccount,
  mapOpeningBalance,
  mapOpeningCompany,
  OPENING_TYPES,
  openingBalancePayload,
} from "../mappers/openingBalances.js";
import { readList } from "./shared.js";

// Both tables of the page in one list, one request for each.
export async function listOpeningBalances(data) {
  const tables = await Promise.all(
    Object.values(OPENING_TYPES).map(async (glType) =>
      (await apiGetAll("GlOpenBalance/GetAll", 25, { glType })).map((row) =>
        mapOpeningBalance(row, data, glType),
      ),
    ),
  );
  return tables.flat();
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
    { ...listed, ...filled, id: row.apiId },
    data,
    company ? OPENING_TYPES.company : OPENING_TYPES.bank,
  );
}

// What the form's first dropdown offers, for a company or an account balance.
export async function listOpeningChoices(company, data) {
  const rows = await readList(
    "GenericList/" + (company ? "GetCompanies" : "GetBank"),
  );
  const map = company ? mapOpeningCompany : mapOpeningAccount;
  return rows.map((row) => map(row, data)).filter((choice) => choice.name);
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
      throw Error("The bank list gives no ledger account for this bank.");
    return { ...record, accountId };
  }
  const rows = choices.filter((row) => row.name === record.Company);
  const choice =
    rows.find((row) => row.currency === record.Currency) || rows[0];
  const customerId =
    choice?.customerId ||
    data.Companies.find((row) => row.Name === record.Company)?.id ||
    record.customerId;
  // The account of another company must not stay on the record.
  const kept = customerId === record.customerId ? record.accountId : 0;
  return { ...record, customerId, accountId: choice?.accountId || kept };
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
