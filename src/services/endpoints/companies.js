import { sameText } from "../../commonFunctions/text.js";
import { apiGet, apiGetAll, getRecord, postRecord, putRecord } from "../api.js";
import { mapBeneficiary } from "../mappers/beneficiaries.js";
import {
  companyPayload,
  currencyPayload,
  filePayload,
  mapCompany,
  mapCompanyChoices,
  mapCompanyCurrency,
  mapCompanyFile,
} from "../mappers/companies.js";
import { createdId, listRows, readList } from "./shared.js";

// Whether an answer already holds the lists that have their own endpoints.
const companyHasParts = (raw = {}) =>
  [
    "currencies",
    "Currencies",
    "files",
    "Files",
    "beneficiaries",
    "Beneficiaries",
  ].some((key) => Array.isArray(raw[key]));

async function withCompanyParts(
  company,
  {
    currencies = true,
    files = true,
    beneficiaries = true,
    generic = false, // Beneficiaries from GenericList, for a transaction form.
    onError,
  } = {},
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
      ? readList(
          (generic ? "GenericList" : "Companies") +
            "/GetBeneficiaries/" +
            company.id,
          onError,
        )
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
    Currencies: nextCurrencies.length
      ? nextCurrencies
      : company.Currencies || [],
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

// Add the companies with these ids that are not known yet, one request each. Used
// for the companies existing payments name.
export async function addCompanies(known, ids, onError) {
  const missing = [...new Set(ids)].filter(
    (id) => id && !known.some((company) => company.id === id),
  );
  const read = await Promise.all(
    missing.map(async (id) => {
      try {
        const raw = await getRecord("Companies/GetById/" + id);
        const company = { ...mapCompany(raw), id, companyId: id };
        // GetCompanies listed it without an id, but with its currencies.
        const listed = known.find(
          (row) => !row.id && row.Name === company.Name,
        );
        return listed?.Currencies?.length
          ? { ...company, Currencies: listed.Currencies }
          : company;
      } catch (err) {
        if (err.status === 401) throw err;
        onError(err);
        return null;
      }
    }),
  );
  const added = read.filter((company) => company?.Name);
  const replaced = (row) =>
    !row.id && added.some((company) => company.Name === row.Name);
  return [...known.filter((row) => !replaced(row)), ...added];
}

// The companies of a Workspace form or listing, from GetCompanies only. `known` are
// the companies read before: they fill in what it leaves out, such as the id and
// the balances. With `all`, known companies missing in GetCompanies are added, for
// a listing that shows names. `ids` is for a form that saves the id of the chosen
// company and reads beneficiaries by it: the user is told when ids are missing.
export async function listCompanyChoices(
  known,
  { beneficiaries = false, all = false, ids = false, onError },
) {
  const choices = mapCompanyChoices(await readList("GenericList/GetCompanies"));
  const find = (rows, { id, Name }) =>
    rows.find((row) => (id ? row.id === id : row.id && row.Name === Name));
  const rows = choices.map((choice) => {
    const full = find(known, choice);
    const id = choice.id || full?.id || 0;
    const Currencies = choice.Currencies.map((row) => ({
      ...full?.Currencies?.find(({ currency }) => currency === row.currency),
      ...row,
    }));
    return {
      ...full,
      ...choice,
      id,
      companyId: id,
      Currencies,
      Beneficiaries: [],
    };
  });
  if (ids && rows.some((row) => !row.id))
    onError(
      Error(
        "The company list has no company id for some companies. Their beneficiaries cannot be shown and their payments cannot be saved.",
      ),
    );
  const others = all
    ? known.filter((row) => row.id && !rows.some(({ id }) => id === row.id))
    : [];
  const parts = {
    currencies: false,
    files: false,
    beneficiaries,
    generic: true,
    onError,
  };
  return Promise.all(
    [...rows, ...others].map((company) => withCompanyParts(company, parts)),
  );
}

function companyFilesFrom(raw = {}) {
  const nested =
    raw.company && typeof raw.company === "object" ? raw.company : {};
  const rows =
    (Array.isArray(raw.files) && raw.files) ||
    (Array.isArray(raw.Files) && raw.Files) ||
    (Array.isArray(nested.files) && nested.files) ||
    (Array.isArray(nested.Files) && nested.Files) ||
    null;
  return rows ? rows.map(mapCompanyFile).filter(Boolean) : null;
}

export async function getCompany(id, options = {}) {
  const raw = await getRecord("Companies/GetById/" + id);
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
  return postRecord("Companies/Create", {
    ...companyPayload(company, userId),
    companyId: 0,
  });
}

export async function updateCompany(company, userId) {
  return putRecord(
    "Companies/UpdateById/" + (company.id || company.companyId),
    companyPayload(company, userId),
  );
}

export async function listCompanyCurrencies(companyId) {
  return listRows(await apiGet("Companies/GetCurrencies/" + companyId)).map(
    mapCompanyCurrency,
  );
}

export async function createCompanyCurrency(companyId, row, userId) {
  return postRecord(
    "Companies/CreateCurrency/" + companyId,
    { ...currencyPayload(row), currencyId: 0 },
    { userId },
  );
}

export async function listCompanyFiles(companyId) {
  return listRows(await apiGet("Companies/GetFiles/" + companyId))
    .map(mapCompanyFile)
    .filter(Boolean);
}

export async function createCompanyFile(companyId, file, userId) {
  return postRecord(
    "Companies/CreateFile/" + companyId,
    { ...filePayload(file), fileId: 0 },
    { userId },
  );
}

export async function updateCompanyFile(file, userId) {
  return putRecord(
    "Companies/UpdateFileById/" + (file.fileId || file.id),
    filePayload(file),
    { userId },
  );
}

async function resolveCompanyId(company, created) {
  const id =
    company.id ||
    company.companyId ||
    createdId(created) ||
    created?.companyId ||
    0;
  if (id) return id;
  const match = (
    await listCompanies({
      currencies: false,
      files: false,
      beneficiaries: false,
    })
  ).find((row) => sameText(row.Name, company.Name));
  return match?.id || 0;
}

async function syncCompanyCurrencies(companyId, currencies, userId) {
  const remote = await listCompanyCurrencies(companyId);
  const saved = [];
  for (const row of currencies || []) {
    const match =
      remote.find(
        (item) => item.currencyId && item.currencyId === row.currencyId,
      ) || remote.find((item) => item.currency === row.currency);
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
