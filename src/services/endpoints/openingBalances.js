import { dateKey } from "../../staticData/data.js";
import { apiGetAll, postRecord, putRecord } from "../api.js";
import {
  mapOpeningBalance,
  openingBalancePayload,
} from "../mappers/openingBalances.js";
import { field } from "../mappers/shared.js";
import { readList } from "./shared.js";

// Both tabs in one list. The mapper tells company and account records apart.
export async function listOpeningBalances(data) {
  return (await apiGetAll("GlOpenBalance/GetAll")).map((row) =>
    mapOpeningBalance(row, data),
  );
}

// The ledger account the server keeps a company's opening balance on.
async function companyAccountId(customerId) {
  const rows = await readList("GlOpenBalance/GetCompanies");
  const row = rows.find(
    (item) =>
      Number(field(item, "customerId", "companyId", "id")) === customerId,
  );
  return Number(field(row, "accountId")) || 0;
}

// Create or update a record. The form holds names, the API stores ids.
export async function saveOpeningBalance(record, data) {
  // Listed without an id: a second Create would duplicate it.
  if (record.apiId === 0)
    throw Error("The server returned this record without an id to update.");
  const next = { ...record };
  if (record.Company === undefined) {
    const account = data["Chart of accounts"].find(
      (row) => row.Code === record.Account,
    );
    next.accountId = account?.id || record.accountId;
  } else {
    const company = data.Companies.find((row) => row.Name === record.Company);
    const customerId = company?.id || record.customerId;
    if (customerId !== record.customerId || !record.accountId)
      next.accountId = await companyAccountId(customerId);
    next.customerId = customerId;
  }
  const body = openingBalancePayload(next, dateKey());
  return record.apiId
    ? putRecord("GlOpenBalance/UpdateById/" + record.apiId, body)
    : postRecord("GlOpenBalance/Create", body);
}
