import {
  apiGet,
  apiGetAll,
  getRecord,
  pageOf,
  postRecord,
  putRecord,
} from "../api.js";
import {
  chartAccountPayload,
  mapChartAccount,
  mapChartChoice,
  segmentsOf,
} from "../mappers/chart.js";
import { createdId, listRows } from "./shared.js";

export async function listChartAccounts() {
  return (await apiGetAll("ChartOfAccounts/GetAll", 100)).map(mapChartAccount);
}

// The accounts a transaction form offers.
export async function listChartChoices() {
  return (await apiGetAll("GenericList/GetChartOfAccounts", 100))
    .map(mapChartChoice)
    .filter((account) => account.Code);
}

// Active accounts of one GenericList endpoint: the first 25 whose code or description
// matches `search`, or every one with `all`.
async function accountsOf(path, { search = "", all = false } = {}) {
  const query = { pageNumber: 1, pageSize: 25, ...(search ? { search } : {}) };
  const rows = all
    ? await apiGetAll(path, 100)
    : pageOf(await apiGet(path, query)).rows;
  return rows
    .map(mapChartChoice)
    .map((account) => ({
      ...account,
      Code: account.Code || String(account.id || ""),
    }))
    .filter((account) => account.Code && account.Status !== "Inactive");
}

// The accounts an expense or loan receipt can use, as the server chooses them.
export const listEntryAccounts = (options) =>
  accountsOf("GenericList/GetExpenseReceiptAccounts", options);

// The accounts of the Others tab of Opening balances.
export const listOtherAccounts = (options) =>
  accountsOf("GenericList/GetOtherAccounts", options);

export async function getChartAccount(id) {
  return mapChartAccount(await getRecord("ChartOfAccounts/GetById/" + id));
}

export async function listChartByLevel(level, parent) {
  const query = parent ? segmentsOf(parent, 4) : {};
  return listRows(
    await apiGet("ChartOfAccounts/GetByLevel/" + level, query),
  ).map(mapChartAccount);
}

export async function createChartAccount(account, userId) {
  return postRecord("ChartOfAccounts/Create", chartAccountPayload(account), {
    userId,
  });
}

export async function updateChartAccount(account, userId) {
  return putRecord(
    "ChartOfAccounts/UpdateById/" + account.id,
    chartAccountPayload(account),
    { userId },
  );
}

export async function saveChartAccount(account, userId) {
  const created = account.id
    ? await updateChartAccount(account, userId)
    : await createChartAccount(account, userId);
  const id = account.id || createdId(created) || 0;
  if (id) {
    try {
      return await getChartAccount(id);
    } catch {
      return { ...account, id };
    }
  }
  const match = (
    await listChartByLevel(account.Level, {
      Code: account.Parent,
    })
  ).find(
    (row) =>
      row.Code === account.Code ||
      row.Name.trim().toLowerCase() === account.Name.trim().toLowerCase(),
  );
  return match || { ...account, id: match?.id || 0 };
}
