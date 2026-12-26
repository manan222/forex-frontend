import { apiGet, apiGetAll, getRecord, postRecord, putRecord } from "../api.js";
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
