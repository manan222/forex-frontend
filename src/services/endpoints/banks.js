import { apiGet, apiGetAll, getRecord, postRecord, putRecord } from "../api.js";
import { bankPayload, mapBank, mapGlAccount } from "../mappers/banks.js";
import { listRows } from "./shared.js";

export async function listBanks() {
  return (await apiGetAll("BankMaster/GetAll")).map(mapBank);
}

export async function getBank(id) {
  // The details can come without the id, which also makes the bank code.
  const bank = await getRecord("BankMaster/GetById/" + id);
  return mapBank({ ...bank, id });
}

// The accounts offered in the GL code dropdown.
export async function listGlAccounts() {
  return listRows(await apiGet("BankMaster/GetGlAccount"))
    .map(mapGlAccount)
    .filter((account) => account.value);
}

export async function createBank(bank, userId) {
  return postRecord("BankMaster/Create", bankPayload(bank, userId), { userId });
}

export async function updateBank(bank, userId) {
  return putRecord(
    "BankMaster/UpdateById/" + bank.id,
    bankPayload(bank, userId),
    { userId },
  );
}

async function resolveBankId(bank, created) {
  // Only a bank id counts: the answer can also hold a userId or accountId.
  const id =
    bank.id ||
    (typeof created === "number" ? created : created?.id || created?.bankId);
  if (id) return id;
  const match = (await listBanks()).find(
    (row) => row["Account number"] === bank["Account number"],
  );
  return match?.id || 0;
}

export async function saveBank(bank, userId) {
  const created = bank.id
    ? await updateBank(bank, userId)
    : await createBank(bank, userId);
  const id = await resolveBankId(bank, created);
  let remote = mapBank(
    typeof created === "object" && created
      ? { ...bankPayload(bank, userId), ...created, id }
      : { ...bankPayload(bank, userId), id },
  );
  if (id && !remote.Name) {
    try {
      remote = await getBank(id);
    } catch {
      remote = { ...remote, id };
    }
  }
  return {
    ...bank,
    ...remote,
    id: id || remote.id || bank.id || 0,
    "Opening date": remote["Opening date"] || bank["Opening date"],
    "Opening balance": remote["Opening balance"] ?? bank["Opening balance"],
    usdRate: remote.usdRate ?? bank.usdRate,
  };
}
