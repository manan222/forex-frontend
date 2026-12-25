import {
  apiDelete,
  apiGet,
  apiGetAll,
  apiPost,
  apiPut,
  pageOf,
  unwrap,
} from "./api.js";
import {
  bankPayload,
  createFormPayload,
  updateFormPayload,
  mapBank,
  mapForm,
  mapUser,
  mapRole,
  mapRoleFunction,
  mapRoleReport,
  roleFunctionsFrom,
  roleReportsFrom,
  createRolePayload,
  updateRolePayload,
  createUserPayload,
  updateUserPayload,
  mapTTPayment,
  createTTPaymentPayload,
  updateTTPaymentPayload,
  mapFrontDesk,
  createFrontDeskPayload,
  updateFrontDeskPayload,
  mapJournal,
  mapJournalLine,
  journalPayload,
  journalLinePayload,
  journalLinesFrom,
  mapLookup,
  mapLookupLine,
  lookupPayload,
  lookupLinePayload,
  mapCompany,
  companyPayload,
  mapCompanyCurrency,
  currencyPayload,
  mapBeneficiary,
  beneficiaryPayload,
  mapCompanyFile,
  filePayload,
  mapCalendar,
  mapCalendarLine,
  calendarPayload,
  calendarLinePayload,
  mapChartAccount,
  chartAccountPayload,
} from "./mappers.js";
import { buildPeriods, periodMap } from "../commonFunctions/calendar.js";
import { lookupRows, lookupSeeds } from "../commonFunctions/lists.js";
import { PAGE_SIZE } from "../commonFunctions/pages.js";

export async function signInRequest(username, password) {
  return apiPost("Login/SignIn", { username, password });
}

export async function signOutRequest() {
  try {
    await apiPost("Login/SignOut", {}, undefined, { timeout: 5000 });
  } catch (err) {
    if (err.status !== 401) throw err;
  }
}

export async function listUsers() {
  return (await apiGetAll("UsersController/GetAll"))
    .filter((row) => row && typeof row === "object")
    .map(mapUser);
}

// Users listing: GET UsersController/GetAll?pageNumber=&pageSize=
export async function listUsersPage({ pageNumber = 1, pageSize = PAGE_SIZE } = {}) {
  const page = pageOf(
    await apiGet("UsersController/GetAll", { pageNumber, pageSize }),
    pageNumber,
    pageSize,
  );
  return {
    users: page.rows.map(mapUser),
    totalRecords: page.totalRecords,
    pageNumber: page.pageNumber,
    pageSize: page.pageSize,
    totalPages: page.totalPages,
  };
}

export async function getUser(id) {
  const raw = unwrap(await apiGet("UsersController/GetById/" + id));
  const header = raw?.user && typeof raw.user === "object" ? raw.user : raw || {};
  return mapUser({
    ...header,
    appUserLine:
      raw?.appUserLine ||
      header.appUserLine ||
      raw?.roles ||
      header.roles ||
      raw?.userRoles ||
      header.userRoles,
    roles: raw?.roles || header.roles,
  });
}

export async function createUser(user, data) {
  return unwrap(
    await apiPost("UsersController/Create", createUserPayload(user, data)),
  );
}

// Edit user: PUT UsersController/UpdateById/${id}
export async function updateUser(user, data) {
  return unwrap(
    await apiPut(
      "UsersController/UpdateById/" + user.id,
      updateUserPayload(user, data),
    ),
  );
}

export async function listBanks() {
  return (await apiGetAll("BankMaster/GetAll")).map(mapBank);
}

export async function getBank(id) {
  return mapBank(unwrap(await apiGet("BankMaster/GetById/" + id)));
}

export async function createBank(bank, userId) {
  return unwrap(
    await apiPost("BankMaster/Create", bankPayload(bank, userId), { userId }),
  );
}

export async function updateBank(bank, userId) {
  return unwrap(
    await apiPut(
      "BankMaster/UpdateById/" + bank.id,
      bankPayload(bank, userId),
      { userId },
    ),
  );
}

async function resolveBankId(bank, created) {
  const id = bank.id || createdId(created) || created?.bankId || 0;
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

export async function listFrontDesks(data) {
  return (await apiGetAll("FrontDesks/GetAll")).map((row) =>
    mapFrontDesk(row, data),
  );
}

export async function getFrontDesk(id, data) {
  return mapFrontDesk(unwrap(await apiGet("FrontDesks/GetById/" + id)), data);
}

export async function createFrontDesk(record, data, userId) {
  return unwrap(
    await apiPost(
      "FrontDesks/Create",
      createFrontDeskPayload(record, data, userId),
    ),
  );
}

export async function updateFrontDesk(record, data, userId) {
  return unwrap(
    await apiPut(
      "FrontDesks/UpdateById/" + record.apiId,
      updateFrontDeskPayload(record, data, userId),
    ),
  );
}

export function createdId(created) {
  if (typeof created === "number") return created || 0;
  const row =
    created?.data && !Array.isArray(created.data) ? created.data : created;
  const nested = row?.company || row?.role || row?.bank || row;
  return (
    nested?.id ||
    nested?.bankId ||
    nested?.companyId ||
    nested?.currencyId ||
    nested?.beneficiaryId ||
    nested?.fileId ||
    nested?.roleId ||
    nested?.userId ||
    nested?.calendarId ||
    nested?.accountId ||
    nested?.lineId ||
    0
  );
}

async function resolveFrontDeskId(record, created, data) {
  const id = createdId(created);
  if (id) return id;
  const match = (await listFrontDesks(data)).find(
    (row) => row.id === record.id,
  );
  return match?.apiId || 0;
}

// Create or update a ticket. The answer may hold only an id or a message, so
// keep the values that were sent and take just the id from it.
export async function saveFrontDesk(record, data, userId) {
  if (record.apiId) {
    await updateFrontDesk(record, data, userId);
    return record;
  }
  const created = await createFrontDesk(record, data, userId);
  return {
    ...record,
    apiId: await resolveFrontDeskId(record, created, data),
    createdBy: userId || 0,
  };
}

export async function listJournals(data) {
  return (await apiGetAll("Journals/GetAll")).map((row) =>
    mapJournal(row, data),
  );
}

export async function getJournal(id, data) {
  return mapJournal(unwrap(await apiGet("Journals/GetById/" + id)), data);
}

export async function getJournalLine(lineId, data) {
  return mapJournalLine(
    unwrap(await apiGet("Journals/GetLineById/" + lineId)),
    data,
  );
}

export async function createJournal(record, data, userId) {
  return unwrap(
    await apiPost("Journals/Create", {
      ...journalPayload(record, data, userId),
      id: 0,
    }),
  );
}

export async function updateJournal(record, data, userId) {
  return unwrap(
    await apiPut(
      "Journals/UpdateById/" + record.apiId,
      { ...journalPayload(record, data, userId), id: record.apiId },
    ),
  );
}

export async function updateJournalLine(line, data, userId) {
  return unwrap(
    await apiPut(
      "Journals/UpdateLineById/" + line.lineId,
      journalLinePayload(line, data),
      { userId },
    ),
  );
}

async function resolveJournalId(record, created, data) {
  const id = record.apiId || createdId(created);
  if (id) return id;
  const match = (await listJournals(data)).find(
    (row) => row.note === record.note && row.date === record.date,
  );
  return match?.apiId || 0;
}

export async function saveJournal(record, data, userId) {
  const payload = {
    ...record,
    lines: journalLinesFrom(record, data).length
      ? journalLinesFrom(record, data)
      : record.lines || [],
  };
  const created = payload.apiId
    ? await updateJournal(payload, data, userId)
    : await createJournal(payload, data, userId);
  // Lines that already exist are saved through their own endpoint.
  if (payload.apiId)
    for (const line of payload.lines)
      if (line.lineId) await updateJournalLine(line, data, userId);
  const apiId = await resolveJournalId(payload, created, data);
  let remote = mapJournal(
    typeof created === "object" && created
      ? {
          ...created,
          id: apiId || created.id,
          lines: created.lines || payload.lines,
        }
      : { id: apiId, lines: payload.lines },
    data,
  );
  if (apiId && !remote.lines.length) {
    try {
      remote = await getJournal(apiId, data);
    } catch {
      remote = { ...remote, apiId, lines: payload.lines };
    }
  }
  return {
    ...payload,
    ...remote,
    id: payload.id || remote.id,
    apiId: apiId || remote.apiId,
    lines: remote.lines?.length ? remote.lines : payload.lines,
  };
}

// The server journal of a posted desk ticket, or null when it is not certain.
// `known` are the journals this browser has linked to transactions.
export async function findDeskJournal(record, known = [], data) {
  const linked =
    record.journalId ||
    known.find((row) => row.apiId && row.id === record.id)?.apiId;
  if (linked) return getJournal(linked, data);
  // The server keeps no ticket number on a journal. Compare its contents, and
  // skip journals that belong to another transaction ("DF-…").
  const others = new Set(
    known.filter((row) => /^DF-/.test(row.id || "")).map((row) => row.apiId),
  );
  const matches = (await listJournals(data)).filter(
    (row) =>
      !others.has(row.apiId) &&
      row.type === record.type &&
      row.date === record.date &&
      row.note === (record.note || record.id),
  );
  const units = Math.round(Number(record.amount) * 100);
  const same = (
    await Promise.all(matches.map((row) => getJournal(row.apiId, data)))
  ).filter((row) =>
    row.lines.some(
      (line) =>
        line.currency === record.currency && Math.abs(line.units) === units,
    ),
  );
  return same.length === 1 ? same[0] : null;
}

export function postedJournal(record, lines) {
  return {
    apiId: record.journalId,
    id: record.id,
    type: record.type || "Voucher",
    date: record.date,
    note: record.note || record.id,
    status: record.status || "Posted",
    lines,
  };
}

export async function listForms() {
  return (await apiGetAll("RegisterForm/GetAll")).map(mapForm);
}

// Register listing: GET RegisterForm/GetAll?pageNumber=&pageSize=
export async function listFormsPage({ pageNumber = 1, pageSize = PAGE_SIZE } = {}) {
  const page = pageOf(
    await apiGet("RegisterForm/GetAll", { pageNumber, pageSize }),
    pageNumber,
    pageSize,
  );
  return {
    forms: page.rows.map(mapForm),
    totalRecords: page.totalRecords,
    pageNumber: page.pageNumber,
    pageSize: page.pageSize,
    totalPages: page.totalPages,
  };
}

export async function getForm(id) {
  return mapForm(unwrap(await apiGet("RegisterForm/GetById/" + id)));
}

export async function createForm(form, userId) {
  return unwrap(
    await apiPost("RegisterForm/Create", createFormPayload(form, userId)),
  );
}

export async function updateForm(form, userId) {
  return unwrap(
    await apiPut(
      "RegisterForm/UpdateById/" + form.id,
      updateFormPayload({ ...form, id: form.id }, userId),
    ),
  );
}

function listOf(payload) {
  if (Array.isArray(payload)) return payload;
  return payload?.data || payload?.items || [];
}

export async function listRoles() {
  return (await apiGetAll("Roles/GetAll")).map((row) => mapRole(row));
}

// Roles listing: GET Roles/GetAll?pageNumber=&pageSize=
export async function listRolesPage({ pageNumber = 1, pageSize = PAGE_SIZE } = {}) {
  const page = pageOf(
    await apiGet("Roles/GetAll", { pageNumber, pageSize }),
    pageNumber,
    pageSize,
  );
  return {
    roles: page.rows.map((row) => mapRole(row)),
    totalRecords: page.totalRecords,
    pageNumber: page.pageNumber,
    pageSize: page.pageSize,
    totalPages: page.totalPages,
  };
}

export async function getRole(id) {
  const raw = unwrap(await apiGet("Roles/GetById/" + id));
  const functions = roleFunctionsFrom(raw);
  const reports = roleReportsFrom(raw);
  if (functions && reports)
    return { ...mapRole(raw, functions, reports), detailed: true };
  const [nextFunctions, nextReports] = await Promise.all([
    functions ? Promise.resolve(functions) : listRoleFunctions(id),
    reports ? Promise.resolve(reports) : listRoleReports(id),
  ]);
  return {
    ...mapRole(raw, nextFunctions, nextReports),
    detailed: true,
  };
}

export async function listRoleFunctions(roleId) {
  return listOf(await apiGet("Roles/GetFunctions/" + roleId)).map(mapRoleFunction);
}

export async function listRoleReports(roleId) {
  return listOf(await apiGet("Roles/GetReports/" + roleId)).map(mapRoleReport);
}

export async function createRole(role, data, userId) {
  return unwrap(
    await apiPost("Roles/Create", createRolePayload(role, data, userId)),
  );
}

export async function updateRole(role, data, userId) {
  return unwrap(
    await apiPut(
      "Roles/UpdateById/" + role.id,
      updateRolePayload(role, data, userId),
    ),
  );
}

async function resolveRoleId(role, created) {
  const id = role.id || createdId(created) || created?.role?.roleId || 0;
  if (id) return id;
  const match = (await apiGetAll("Roles/GetAll"))
    .map((row) => mapRole(row))
    .find((row) => row.Name.toLowerCase() === role.Name.toLowerCase());
  return match?.id || 0;
}

export async function saveRole(role, data, userId) {
  const created = role.id
    ? await updateRole(role, data, userId)
    : await createRole(role, data, userId);
  const roleId = await resolveRoleId(role, created);
  if (!roleId) throw new Error("The role was saved without an id.");
  const remote = mapRole(
    typeof created === "object" && created ? created : {},
  );
  return {
    ...role,
    id: roleId,
    Forms: remote.Forms.length ? remote.Forms : role.Forms,
    Reports: remote.Reports.length ? remote.Reports : role.Reports,
    detailed: true,
  };
}

export async function listTTPayments(data) {
  return (await apiGetAll("TTPayments/GetAll")).map((row) =>
    mapTTPayment(row, data),
  );
}

// TT listing: GET TTPayments/GetAll?pageNumber=&pageSize=
export async function listTTPaymentsPage(
  { pageNumber = 1, pageSize = PAGE_SIZE } = {},
  data,
) {
  const page = pageOf(
    await apiGet("TTPayments/GetAll", { pageNumber, pageSize }),
    pageNumber,
    pageSize,
  );
  return {
    payments: page.rows.map((row) => mapTTPayment(row, data)),
    totalRecords: page.totalRecords,
    pageNumber: page.pageNumber,
    pageSize: page.pageSize,
    totalPages: page.totalPages,
  };
}

export async function getTTPayment(id, data) {
  return mapTTPayment(unwrap(await apiGet("TTPayments/GetById/" + id)), data);
}

export async function createTTPayment(record, data) {
  return unwrap(
    await apiPost("TTPayments/Create", createTTPaymentPayload(record, data)),
  );
}

export async function updateTTPayment(record, data) {
  return unwrap(
    await apiPut(
      "TTPayments/UpdateById/" + record.apiId,
      updateTTPaymentPayload(record, data),
    ),
  );
}

async function resolveTTPaymentId(record, created, data) {
  const id = record.apiId || createdId(created);
  if (id) return id;
  const match = (await listTTPayments(data)).find(
    (row) =>
      row.id === record.id ||
      (record.docNum && row.id === record.docNum),
  );
  return match?.apiId || 0;
}

export async function saveTTPayment(record, data) {
  const created = record.apiId
    ? await updateTTPayment(record, data)
    : await createTTPayment(record, data);
  const apiId = await resolveTTPaymentId(record, created, data);
  let remote = mapTTPayment(
    typeof created === "object" && created
      ? { ...created, id: apiId || created.id }
      : { id: apiId },
    data,
  );
  if (apiId && !remote.companyId) {
    try {
      remote = await getTTPayment(apiId, data);
    } catch {
      remote = { ...remote, apiId };
    }
  }
  return {
    ...record,
    ...remote,
    id: record.id || remote.id,
    apiId: apiId || remote.apiId,
    target: record.target,
    sender: record.sender,
    internalRate: record.internalRate,
    company: record.company || remote.company,
    beneficiary: record.beneficiary || remote.beneficiary,
    recipientBank: record.recipientBank,
    swift: record.swift,
    accountEnd: record.accountEnd,
    recipientCountry: record.recipientCountry || remote.recipientCountry,
    countryCode: record.countryCode,
    city: record.city,
    branch: record.branch,
    bankAddress: record.bankAddress,
    recipientAddress: record.recipientAddress,
    firstBy: record.firstBy,
    firstOn: record.firstOn,
    approvedBy: record.approvedBy,
    approvedOn: record.approvedOn || remote.approvedOn,
    bank: record.bank || remote.bank,
    status: record.status || remote.status,
  };
}

function listRows(payload) {
  const body = unwrap(payload);
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.items)) return body.items;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

// Read a child list such as a company's currencies. A 404 means it has none.
// Other failures go to `onError` so one bad record cannot empty a listing;
// without `onError` they are thrown.
async function readList(path, onError) {
  try {
    return listRows(await apiGet(path));
  } catch (err) {
    if (err.status === 404) return [];
    if (!onError || err.status === 401) throw err;
    onError(err);
    return [];
  }
}

export async function listLookupHeaders() {
  return (await apiGetAll("Lookup/GetAll")).map(mapLookup);
}

export async function listLookups() {
  const headers = await listLookupHeaders();
  return Promise.all(
    headers.map((header) =>
      header.id ? getLookup(header.id) : Promise.resolve(header),
    ),
  );
}

let lookupSeedRun = null;

async function seedLookups(existing, userId, fillEmpty = true) {
  const rows = existing || [];
  let changed = false;
  for (const seed of lookupSeeds) {
    const match = rows.find((row) =>
      seed.aliases.some(
        (alias) => alias.toLowerCase() === String(row.code || "").toLowerCase(),
      ),
    );
    try {
      if (!match) {
        await createLookup(
          { id: 0, code: seed.code, application: seed.application },
          lookupRows(seed.code, seed.values),
          userId,
        );
        changed = true;
      } else if (fillEmpty && !(match.lines || []).length) {
        await updateLookup(
          {
            id: match.id,
            code: match.code || seed.code,
            application: match.application || seed.application,
          },
          lookupRows(seed.code, seed.values),
          userId,
        );
        changed = true;
      }
    } catch {
      // Keep the lists already loaded if a seed write is refused.
    }
  }
  return changed ? listLookupHeaders() : rows;
}

export async function ensureLookupSeeds(existing, userId, fillEmpty = true) {
  if (lookupSeedRun) return lookupSeedRun;
  lookupSeedRun = seedLookups(existing, userId, fillEmpty).finally(() => {
    lookupSeedRun = null;
  });
  return lookupSeedRun;
}

export async function getLookup(id) {
  return { ...mapLookup(unwrap(await apiGet("Lookup/GetById/" + id))), detailed: true };
}

export async function getLookupByCode(code) {
  return {
    ...mapLookup(
      unwrap(await apiGet("Lookup/GetByCode/" + encodeURIComponent(code))),
    ),
    detailed: true,
  };
}

export async function getLookupLine(lineId) {
  return mapLookupLine(unwrap(await apiGet("Lookup/GetLineById/" + lineId)));
}

export async function createLookup(header, rows, userId) {
  return unwrap(
    await apiPost("Lookup/Create", {
      ...lookupPayload({ ...header, id: 0 }, rows, userId),
      id: 0,
    }),
  );
}

export async function updateLookup(header, rows, userId) {
  return unwrap(
    await apiPut(
      "Lookup/UpdateById/" + header.id,
      lookupPayload(header, rows, userId),
    ),
  );
}

export async function deleteLookup(id) {
  return unwrap(await apiDelete("Lookup/DeleteById/" + id));
}

export async function updateLookupLine(line, userId) {
  return unwrap(
    await apiPut(
      "Lookup/UpdateLineById/" + line.lineId,
      lookupLinePayload(line),
      { userId },
    ),
  );
}

export async function deleteLookupLine(lineId) {
  return unwrap(await apiDelete("Lookup/DeleteLineById/" + lineId));
}

async function resolveLookupId(header, created) {
  const id = header.id || createdId(created) || created?.id || 0;
  if (id) return id;
  const match = (await listLookupHeaders()).find(
    (row) => row.code.toLowerCase() === String(header.code || "").toLowerCase(),
  );
  return match?.id || 0;
}

export async function saveLookupList(list, rows, data, userId) {
  const existing =
    (data.Lookups || []).find(
      (row) => row.code?.toLowerCase() === list.toLowerCase(),
    ) ||
    (rows.find((row) => row.lookupId)
      ? { id: rows.find((row) => row.lookupId).lookupId, code: list }
      : null);
  const header = {
    id: existing?.id || 0,
    code: list,
    application: existing?.application || "Management",
  };
  const active = rows.filter((row) => row.Status !== "Inactive");
  const created = header.id
    ? await updateLookup(header, active, userId)
    : await createLookup(header, active, userId);
  const id = await resolveLookupId(header, created);
  const remote = mapLookup(
    typeof created === "object" && created
      ? { ...created, id, code: created.code || list, lines: created.lines }
      : { id, code: list, lines: active },
  );
  let lines = remote.lines.length ? remote.lines : [];
  if (id && !lines.length) lines = (await getLookup(id)).lines;
  if (id) {
    let dirty = false;
    for (const row of rows) {
      if (row.Status !== "Inactive") continue;
      const match =
        lines.find((line) => line.lineId && line.lineId === row.lineId) ||
        lines.find(
          (line) => line.Code.toLowerCase() === row.Code.toLowerCase(),
        );
      if (match?.lineId) {
        await deleteLookupLine(match.lineId);
        dirty = true;
      }
    }
    for (const row of active) {
      const match =
        lines.find((line) => line.lineId && line.lineId === row.lineId) ||
        lines.find(
          (line) => line.Code.toLowerCase() === row.Code.toLowerCase(),
        );
      if (match?.lineId && (match.Code !== row.Code || match.Value !== row.Value)) {
        await updateLookupLine({ ...row, lineId: match.lineId }, userId);
        dirty = true;
      }
    }
    if (dirty) lines = (await getLookup(id)).lines;
  }
  const saved = rows.map((row, i) => {
    const line =
      row.Status === "Inactive"
        ? null
        : lines.find((item) => item.lineId && item.lineId === row.lineId) ||
          lines.find(
            (item) => item.Code.toLowerCase() === row.Code.toLowerCase(),
          );
    return {
      ...row,
      ...(line || {}),
      List: list,
      Code: row.Code,
      Value: row.Value,
      Status: row.Status || "Active",
      Order: row.Order || i + 1,
      lookupId: id,
      lineId: row.Status === "Inactive" ? 0 : line?.lineId || row.lineId || 0,
    };
  });
  return {
    header: {
      id,
      code: list,
      application: header.application,
      lines: saved,
      detailed: true,
    },
    rows: saved,
  };
}

function companyHasParts(raw = {}) {
  const source = raw.company && typeof raw.company === "object" ? raw : raw;
  return (
    Array.isArray(source.currencies) ||
    Array.isArray(source.Currencies) ||
    Array.isArray(source.files) ||
    Array.isArray(source.Files) ||
    Array.isArray(source.beneficiaries) ||
    Array.isArray(source.Beneficiaries)
  );
}

async function withCompanyParts(
  company,
  { currencies = true, files = true, beneficiaries = true, onError } = {},
) {
  if (!company.id) return company;
  const [currencyRows, fileRows, beneficiaryRows] = await Promise.all([
    currencies && !(company.Currencies || []).length
      ? readList("Companies/GetCurrencies/" + company.id, onError)
      : Promise.resolve(null),
    files && !(company.files || []).length
      ? readList("Companies/GetFiles/" + company.id, onError)
      : Promise.resolve(null),
    beneficiaries && !(company.Beneficiaries || []).length
      ? readList("Companies/GetBeneficiaries/" + company.id, onError)
      : Promise.resolve(null),
  ]);
  const nextCurrencies = currencyRows
    ? currencyRows.map(mapCompanyCurrency)
    : company.Currencies || [];
  const nextFiles = fileRows
    ? fileRows.map(mapCompanyFile).filter(Boolean)
    : company.files || [];
  const nextBeneficiaries = beneficiaryRows
    ? beneficiaryRows.map((row) => mapBeneficiary(row, company.Name))
    : company.Beneficiaries || [];
  return {
    ...company,
    Currencies: nextCurrencies.length ? nextCurrencies : company.Currencies || [],
    files: nextFiles.length ? nextFiles : company.files || [],
    attachment: nextFiles[0] || company.attachment || null,
    Beneficiaries: nextBeneficiaries.length
      ? nextBeneficiaries
      : company.Beneficiaries || [],
  };
}

export async function listCompanies(options = {}) {
  const companies = (await apiGetAll("Companies/GetAll")).map(mapCompany);
  if (
    options.currencies === false &&
    options.files === false &&
    options.beneficiaries === false
  )
    return companies;
  return Promise.all(
    companies.map((company) => withCompanyParts(company, options)),
  );
}

function companyFilesFrom(raw = {}) {
  const nested = raw.company && typeof raw.company === "object" ? raw.company : {};
  const rows =
    (Array.isArray(raw.files) && raw.files) ||
    (Array.isArray(raw.Files) && raw.Files) ||
    (Array.isArray(nested.files) && nested.files) ||
    (Array.isArray(nested.Files) && nested.Files) ||
    null;
  return rows ? rows.map(mapCompanyFile).filter(Boolean) : null;
}

export async function getCompany(id, options = {}) {
  const raw = unwrap(await apiGet("Companies/GetById/" + id));
  const mapped = mapCompany(raw);
  const listed = companyFilesFrom(raw);
  const files =
    listed ||
    (options.files === false || !mapped.id
      ? mapped.files || []
      : await listCompanyFiles(mapped.id));
  const next = companyHasParts(raw)
    ? mapped
    : await withCompanyParts(mapped, options);
  return {
    ...next,
    files: files.length ? files : next.files || [],
    attachment: files[0] || next.attachment || next.files?.[0] || null,
  };
}

export async function createCompany(company, userId) {
  return unwrap(
    await apiPost("Companies/Create", {
      ...companyPayload(company, userId),
      companyId: 0,
    }),
  );
}

export async function updateCompany(company, userId) {
  return unwrap(
    await apiPut(
      "Companies/UpdateById/" + (company.id || company.companyId),
      companyPayload(company, userId),
    ),
  );
}

export async function listCompanyCurrencies(companyId) {
  return listRows(await apiGet("Companies/GetCurrencies/" + companyId)).map(
    mapCompanyCurrency,
  );
}

export async function getCompanyCurrency(id) {
  return mapCompanyCurrency(
    unwrap(await apiGet("Companies/GetCurrencyById/" + id)),
  );
}

export async function createCompanyCurrency(companyId, row, userId) {
  return unwrap(
    await apiPost(
      "Companies/CreateCurrency/" + companyId,
      { ...currencyPayload(row), currencyId: 0 },
      { userId },
    ),
  );
}

export async function updateCompanyCurrency(row, userId) {
  return unwrap(
    await apiPut(
      "Companies/UpdateCurrencyById/" + row.currencyId,
      currencyPayload(row),
      { userId },
    ),
  );
}

export async function listCompanyBeneficiaries(companyId, companyName) {
  return listRows(
    await apiGet("Companies/GetBeneficiaries/" + companyId),
  ).map((row) => mapBeneficiary(row, companyName));
}

export async function getCompanyBeneficiary(id, companyName) {
  return mapBeneficiary(
    unwrap(await apiGet("Companies/GetBeneficiaryById/" + id)),
    companyName,
  );
}

export async function createCompanyBeneficiary(companyId, row, userId) {
  return unwrap(
    await apiPost(
      "Companies/CreateBeneficiary/" + companyId,
      { ...beneficiaryPayload(row), beneficiaryId: 0 },
      { userId },
    ),
  );
}

export async function updateCompanyBeneficiary(row, userId) {
  const id = row.id || row.beneficiaryId;
  if (!id) throw Error("This beneficiary cannot be updated.");
  return unwrap(
    await apiPut(
      "Companies/UpdateBeneficiaryById/" + id,
      { ...beneficiaryPayload({ ...row, id }), beneficiaryId: id },
      { userId },
    ),
  );
}

export async function listCompanyFiles(companyId) {
  return listRows(await apiGet("Companies/GetFiles/" + companyId))
    .map(mapCompanyFile)
    .filter(Boolean);
}

export async function getCompanyFile(id) {
  return mapCompanyFile(unwrap(await apiGet("Companies/GetFileById/" + id)));
}

export async function createCompanyFile(companyId, file, userId) {
  return unwrap(
    await apiPost(
      "Companies/CreateFile/" + companyId,
      { ...filePayload(file), fileId: 0 },
      { userId },
    ),
  );
}

export async function updateCompanyFile(file, userId) {
  return unwrap(
    await apiPut(
      "Companies/UpdateFileById/" + (file.fileId || file.id),
      filePayload(file),
      { userId },
    ),
  );
}

async function resolveCompanyId(company, created) {
  const id =
    company.id || company.companyId || createdId(created) || created?.companyId || 0;
  if (id) return id;
  const match = (await listCompanies({
    currencies: false,
    files: false,
    beneficiaries: false,
  })).find(
    (row) => row.Name.toLowerCase() === company.Name.toLowerCase(),
  );
  return match?.id || 0;
}

async function syncCompanyCurrencies(companyId, currencies, userId) {
  const remote = await listCompanyCurrencies(companyId);
  const saved = [];
  for (const row of currencies || []) {
    const match =
      remote.find((item) => item.currencyId && item.currencyId === row.currencyId) ||
      remote.find((item) => item.currency === row.currency);
    if (match?.currencyId) {
      saved.push({ ...row, ...match, currencyId: match.currencyId });
    } else {
      const created = await createCompanyCurrency(companyId, row, userId);
      saved.push({
        ...row,
        currencyId: createdId(created) || created?.currencyId || 0,
      });
    }
  }
  return saved;
}

export async function saveCompany(company, data, userId) {
  const created =
    company.id || company.companyId
      ? await updateCompany(company, userId)
      : await createCompany(company, userId);
  const id = await resolveCompanyId(company, created);
  let saved = mapCompany(
    typeof created === "object" && created
      ? { ...companyPayload(company, userId), ...created, companyId: id }
      : { ...company, companyId: id },
  );
  saved = {
    ...company,
    ...saved,
    id,
    companyId: id,
    Name: company.Name,
    Code: company.Code || saved.Code,
    Currencies: company.Currencies,
    attachment: company.attachment,
  };
  if (id) {
    saved.Currencies = await syncCompanyCurrencies(
      id,
      company.Currencies,
      userId,
    );
    if (company.attachment) {
      const files = await listCompanyFiles(id);
      const current = files[0];
      const file = {
        ...company.attachment,
        fileId: company.attachment.fileId || current?.fileId,
      };
      if (!file.fileId || file.fileId !== current?.fileId) {
        const remoteFile = file.fileId
          ? await updateCompanyFile(file, userId)
          : await createCompanyFile(id, file, userId);
        saved.attachment = {
          ...company.attachment,
          ...(mapCompanyFile(remoteFile) || {}),
          name: company.attachment.name,
        };
      } else {
        saved.attachment = { ...current, ...company.attachment };
      }
    }
    try {
      const remote = await getCompany(id);
      return {
        ...saved,
        ...remote,
        Name: company.Name,
        Code: company.Code || remote.Code,
        Currencies: remote.Currencies?.length
          ? remote.Currencies
          : saved.Currencies,
        attachment: saved.attachment || remote.attachment,
        "Opening date": company["Opening date"] || remote["Opening date"],
      };
    } catch {
      return saved;
    }
  }
  return saved;
}

export async function saveBeneficiary(row, data, userId) {
  const company = (data.Companies || []).find((item) => item.Name === row.Company);
  const companyId =
    company?.id || company?.companyId || row.companyId || row.headerId || 0;
  const beneficiaryId = row.id || row.beneficiaryId || 0;
  if (!beneficiaryId && !companyId) throw Error("Select a registered company.");
  const created = beneficiaryId
    ? await updateCompanyBeneficiary({ ...row, id: beneficiaryId }, userId)
    : await createCompanyBeneficiary(companyId, row, userId);
  const id = beneficiaryId || createdId(created) || created?.beneficiaryId || 0;
  return {
    ...row,
    ...mapBeneficiary(
      typeof created === "object" && created ? created : row,
      row.Company,
    ),
    id: id || row.id,
    Company: row.Company,
    companyId,
  };
}

export async function listCalendarLines(headerId, calendar = {}) {
  return listRows(await apiGet("Calendar/GetLines/" + headerId)).map((row) =>
    mapCalendarLine(row, calendar.FiscalYear),
  );
}

function fillCalendarLines(calendar, lines) {
  const generated = buildPeriods(
    calendar.FiscalYear,
    calendar.StartDate,
    calendar.EndDate,
  );
  const source = lines.length ? lines : generated;
  return source.map((line) => {
    const match =
      generated.find((row) => row.Period === line.Period) ||
      generated.find(
        (row) => row.Period.slice(0, 3) === String(line.Period || "").slice(0, 3),
      );
    return {
      ...match,
      ...line,
      "Start date": line["Start date"] || match?.["Start date"] || "",
      "End date": line["End date"] || match?.["End date"] || "",
      Quarter: line.Quarter || match?.Quarter || "",
      key: line.key || match?.key || "",
    };
  });
}

// Without its lines a calendar falls back to generated "Not Opened" periods,
// which block posting rather than allow it by mistake.
async function withCalendarLines(calendar, onError) {
  if (!calendar.id) return calendar;
  if ((calendar.lines || []).length)
    return { ...calendar, lines: fillCalendarLines(calendar, calendar.lines) };
  try {
    const lines = await listCalendarLines(calendar.id, calendar);
    return { ...calendar, lines: fillCalendarLines(calendar, lines) };
  } catch (err) {
    if (err.status !== 404) onError?.(err);
    return { ...calendar, lines: fillCalendarLines(calendar, []) };
  }
}

export async function listCalendars({ lines = false, onError } = {}) {
  const rows = (await apiGetAll("Calendar/GetAll")).map(mapCalendar);
  if (!lines) return rows;
  return Promise.all(rows.map((row) => withCalendarLines(row, onError)));
}

export async function getCalendar(id) {
  const mapped = mapCalendar(unwrap(await apiGet("Calendar/GetById/" + id)));
  return withCalendarLines(mapped);
}

export async function createCalendar(calendar, userId) {
  return unwrap(
    await apiPost("Calendar/Create", {
      ...calendarPayload(calendar, userId),
      calendarId: 0,
    }),
  );
}

export async function updateCalendar(calendar, userId) {
  const id = calendar.id || calendar.calendarId;
  return unwrap(
    await apiPut("Calendar/UpdateById/" + id, {
      ...calendarPayload(calendar, userId),
      calendarId: id,
    }),
  );
}

export async function updateCalendarLine(line, userId) {
  return unwrap(
    await apiPut(
      "Calendar/UpdateLineById/" + (line.lineId || line.id),
      calendarLinePayload(line),
      { userId },
    ),
  );
}

// Create a calendar and return it with the code, year, dates and periods from
// the answer. Values missing there are read with GetById.
async function addCalendar(calendar, userId) {
  const created = await createCalendar(calendar, userId);
  const answer = mapCalendar(
    created && typeof created === "object"
      ? created
      : { id: Number(created) || 0 },
  );
  const complete = answer.FiscalYear && answer.StartDate && answer.EndDate;
  try {
    if (answer.id && complete)
      return {
        ...(await withCalendarLines(answer)),
        Description: answer.Description || calendar.Description,
      };
    // An answer without an id: the newest calendar with this description.
    const id =
      answer.id ||
      Math.max(
        0,
        ...(await listCalendars())
          .filter((row) => row.Description === calendar.Description)
          .map((row) => row.id),
      );
    if (id) return await getCalendar(id);
  } catch (err) {
    if (err.status === 401) throw err;
  }
  // The calendar exists, so do not invite a second save.
  throw Error(
    "The calendar was saved, but its details could not be read. Close this form and reload the page.",
  );
}

export async function saveCalendar(calendar, userId) {
  if (!calendar.id) return addCalendar(calendar, userId);
  await updateCalendar(calendar, userId);
  const saved = await getCalendar(calendar.id);
  const wanted = calendar.lines || [];
  const nextLines = [];
  for (const line of saved.lines || []) {
    const match =
      wanted.find((row) => row.lineId && row.lineId === line.lineId) ||
      wanted.find((row) => row.Period === line.Period);
    const next = match ? { ...line, Status: match.Status } : line;
    if (next.lineId && match && match.Status !== line.Status)
      await updateCalendarLine(next, userId);
    nextLines.push(next);
  }
  return {
    ...saved,
    Description: calendar.Description,
    lines: nextLines.length ? nextLines : wanted,
  };
}

export async function listChartAccounts() {
  return (await apiGetAll("ChartOfAccounts/GetAll", 100)).map(mapChartAccount);
}

export async function getChartAccount(id) {
  return mapChartAccount(
    unwrap(await apiGet("ChartOfAccounts/GetById/" + id)),
  );
}

export async function listChartByLevel(level, parent) {
  const query = {};
  if (parent) {
    const parts = String(parent.Code || "")
      .split("-")
      .filter(Boolean);
    query.segment1 = parent.segment1 || parts[0] || "";
    query.segment2 = parent.segment2 || parts[1] || "";
    query.segment3 = parent.segment3 || parts[2] || "";
    query.segment4 = parent.segment4 || parts[3] || "";
  }
  return listOf(
    await apiGet("ChartOfAccounts/GetByLevel/" + level, query),
  ).map(mapChartAccount);
}

export async function createChartAccount(account, userId) {
  return unwrap(
    await apiPost("ChartOfAccounts/Create", chartAccountPayload(account), {
      userId,
    }),
  );
}

export async function updateChartAccount(account, userId) {
  return unwrap(
    await apiPut(
      "ChartOfAccounts/UpdateById/" + account.id,
      chartAccountPayload(account),
      { userId },
    ),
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
  const match = (await listChartByLevel(account.Level, {
    Code: account.Parent,
  })).find(
    (row) =>
      row.Code === account.Code ||
      row.Name.trim().toLowerCase() === account.Name.trim().toLowerCase(),
  );
  return match || { ...account, id: match?.id || 0 };
}

export { periodMap };

