import { apiGet, apiGetAll, getRecord, postRecord, putRecord } from "../api.js";
import {
  bankPayload,
  mapBank,
  mapBankChoice,
  mapGlAccount,
} from "../mappers/banks.js";
import { bankGroups } from "../../commonFunctions/lists.js";
import { listRows, readList } from "./shared.js";

export async function listBanks(bankUse) {
  return (
    await apiGetAll(
      "BankMaster/GetAll",
      undefined,
      bankUse ? { bankUse } : {},
    )
  ).map(mapBank);
}

// Banks and branches, each from its own GetAll query. The two groups do not
// overlap, so the dedupe below only guards against a server that ignores the
// filter and answers both with the whole listing.
export async function listAllBanks() {
  const groups = await Promise.all(bankGroups.map(listBanks));
  const seen = new Set();
  return groups.flat().filter((bank) => {
    const key = bank.id || bank.Name;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// The row of a bank in another list, by id or else by name.
const sameBank = (rows, { id, Name }) =>
  rows.find((bank) => (id ? bank.id === id : bank.id && bank.Name === Name));

// A choice over what is known of the bank. A ledger account is named after its
// bank, so the known name stays.
const completed = (choice, ...known) => {
  const full = Object.assign({}, ...known);
  return { ...full, ...choice, Name: full.Name || choice.Name };
};
// One GenericList/GetBank row, including a bare id or name.
function bankChoiceOf(raw) {
  if (raw == null || raw === "") return {};
  if (typeof raw === "string" || typeof raw === "number") {
    const id = Number(raw);
    return Number.isInteger(id) && String(raw).trim() === String(id)
      ? { id }
      : { Name: String(raw) };
  }
  return mapBankChoice(raw);
}

// Bank details from GenericList. BankMaster is read only when that list fails.
export async function bankDetails(id) {
  try {
    const raw = await getRecord("GenericList/GetBankMasterById", {
      bankId: id,
    });
    return {
      ...mapBankChoice({ ...raw, id: raw?.id || raw?.bankId || id }),
      id,
    };
  } catch (err) {
    if (err.status === 401) throw err;
    return getBank(id);
  }
}

const filledBank = (bank, detail) => ({
  ...detail,
  ...bank,
  id: bank.id || detail.id,
  Name: bank.Name || detail.Name,
  Currency: bank.Currency || detail.Currency,
  accountId: bank.accountId || detail.accountId,
});

// The banks of a transaction form, from GenericList/GetBank. `known` are the
// banks read before. A row that has only an id, or no currency, is completed
// from GenericList/GetBankMasterById. A bank that still has a name stays in the
// dropdown, so a missing currency cannot empty the list.
export async function listBankChoices(known, { posting = false, onError }) {
  const banks = (await readList("GenericList/GetBank"))
    .map(bankChoiceOf)
    .map((choice) => completed(choice, sameBank(known || [], choice)));
  const full = await Promise.all(
    banks.map(async (bank) => {
      const ready =
        bank.Name &&
        (!posting ||
          (bank.id &&
            bank.Currency &&
            bank.accountId !== undefined &&
            bank.Use !== undefined &&
            bank["Bank type"] !== undefined));
      if (ready || !bank.id) return bank;
      try {
        return filledBank(bank, await bankDetails(bank.id));
      } catch (err) {
        if (err.status === 401) throw err;
        onError?.(err);
        return bank;
      }
    }),
  );
  return full.filter((bank) => bank.Name);
}

// Banks for a TT payment. GetBank names every bank the form may have to show,
// and GetRemitterBanks adds the accounts a TT may be sent from with their id,
// currency, use and account title, which GetBank leaves out. Without those the
// remitter could not be filtered or saved as FundingBank.
export async function listTTBanks(known, { posting = false, onError } = {}) {
  const [all, remitters] = await Promise.all([
    listBankChoices(known, { posting, onError }),
    readList("GenericList/GetRemitterBanks", onError).then((rows) =>
      rows.map(mapBankChoice),
    ),
  ]);
  const banks = new Map();
  for (const bank of all) if (bank.Name) banks.set(bank.id || bank.Name, bank);
  // A remitter row is the fresher one: it comes straight from BankMaster.
  for (const bank of remitters) {
    if (!bank.id || !bank.Name) continue;
    const older = sameBank(all, bank) || banks.get(bank.Name);
    if (older?.Name && banks.has(older.id || older.Name))
      banks.delete(older.id || older.Name);
    banks.set(bank.id, completed(bank, older));
  }
  return [...banks.values()];
}

// Banks for the Forex desk, from GenericList only. GetForeignBanks and
// GetSettlementBanks fill the two dropdowns: `Foreign` and "Settlement account"
// tell which one a bank is in. GetBank adds what they leave out, and the names
// of other banks on older tickets.
export async function listDeskBanks(known, onError) {
  const read = async (list) =>
    (await readList("GenericList/" + list, onError)).map(mapBankChoice);
  const [all, foreign, settlement] = await Promise.all(
    ["GetBank", "GetForeignBanks", "GetSettlementBanks"].map(read),
  );
  // Only the list a bank came in sets its two flags, never an older copy.
  const plain = (bank) => {
    const { Foreign, "Settlement account": settles, ...rest } = bank;
    return rest;
  };
  const older = known.map(plain);
  const listed = all.map(plain);
  const banks = new Map();
  // Later rows are fresher and win over the ones added before.
  function add(rows, flags) {
    for (const choice of rows.map(plain)) {
      const bank = completed(
        choice,
        sameBank(older, choice),
        sameBank(listed, choice),
      );
      if (bank.id && bank.Name)
        banks.set(bank.id, { ...banks.get(bank.id), ...bank, ...flags });
    }
  }
  const neither = { Foreign: false, "Settlement account": "No" };
  add([...older.filter((bank) => bank.id), ...listed], neither);
  add(foreign, { Foreign: true });
  add(settlement, { "Settlement account": "Yes" });
  // Without its currency a bank cannot be offered. Read that bank alone.
  return Promise.all(
    [...banks.values()].map(async (bank) => {
      const offered = bank.Foreign || bank["Settlement account"] === "Yes";
      if (bank.Currency || !offered) return bank;
      try {
        const { Foreign, "Settlement account": settles } = bank;
        const full = await getBank(bank.id);
        return { ...bank, ...full, Foreign, "Settlement account": settles };
      } catch (err) {
        if (err.status === 401) throw err;
        onError(err);
        return { ...bank, ...neither };
      }
    }),
  );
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
