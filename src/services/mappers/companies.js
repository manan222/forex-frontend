import { mapBeneficiary } from "./beneficiaries.js";
import { field } from "./shared.js";

export function mapCompanyCurrency(raw = {}) {
  const currency = raw.currencyName || raw.currency || raw.Currency || "USD";
  const debit = Number(raw.debit) || 0;
  const credit = Number(raw.credit) || 0;
  return {
    currencyId: raw.currencyId || raw.id || 0,
    // The ledger account the server created for this currency. Read only: it is
    // never sent back, so saving a company cannot change it.
    accountId: Number(field(raw, "accountId", "glAccountId")) || 0,
    currency,
    balance: raw.balance ?? debit - credit,
    debit,
    credit,
    status: raw.status || "Active",
    usdRate: raw.usdRate,
  };
}

// Companies from GenericList/GetCompanies, which has one row per company and
// currency: { companyId, accountId, accountName, currencyName, currencyId }.
// `id` is 0 while the rows carry no companyId; a currencyId must never be used
// for it. `accountId` is the ledger account of that company and currency, which
// the debit account dropdown carries as its value.
export function mapCompanyChoices(rows) {
  const companies = new Map();
  for (const raw of rows) {
    const Name = field(raw, "accountName", "companyName") || "";
    const id = Number(field(raw, "companyId")) || 0;
    if (!Name) continue;
    const key = id || Name;
    if (!companies.has(key)) companies.set(key, { id, Name, Currencies: [] });
    const currency = field(raw, "currencyName", "currency");
    if (currency)
      companies.get(key).Currencies.push({
        currencyId: Number(field(raw, "currencyId")) || 0,
        accountId: Number(field(raw, "accountId", "glAccountId")) || 0,
        currency,
      });
  }
  return [...companies.values()];
}

export function currencyPayload(row) {
  const balance = Number(row.balance) || 0;
  return {
    currencyId: row.currencyId || 0,
    currencyName: row.currency,
    debit: balance > 0 ? balance : 0,
    credit: balance < 0 ? -balance : 0,
    status: row.status || "Active",
  };
}

export function mapCompanyFile(raw = {}) {
  if (typeof raw === "string" && raw.trim())
    return { id: raw.trim(), fileId: 0, name: raw.trim(), filePath: "" };
  if (!raw || typeof raw !== "object") return null;
  const fileId = raw.fileId || raw.FileId || raw.id || 0;
  const name = raw.fileName || raw.FileName || raw.name || "";
  const filePath = raw.filePath || raw.FilePath || "";
  if (!fileId && !name && !filePath) return null;
  return {
    id: fileId || filePath || name,
    fileId,
    name: name || "Supporting PDF",
    filePath,
  };
}

export function filePayload(file) {
  return {
    fileId: file?.fileId || 0,
    fileName: file?.name || file?.fileName || "",
    filePath: file?.filePath || String(file?.id || ""),
  };
}

export function mapCompany(raw = {}) {
  const nested =
    raw.company && typeof raw.company === "object" ? raw.company : null;
  if (nested) {
    raw = {
      ...nested,
      currencies: raw.currencies || nested.currencies || nested.Currencies,
      beneficiaries:
        raw.beneficiaries || nested.beneficiaries || nested.Beneficiaries,
      files:
        (Array.isArray(raw.files) && raw.files.length && raw.files) ||
        (Array.isArray(raw.Files) && raw.Files.length && raw.Files) ||
        nested.files ||
        nested.Files ||
        raw.files ||
        raw.Files,
    };
  }
  const type = raw.accountType || raw.Type || "Company";
  const currencies = (raw.currencies || raw.Currencies || []).map(
    mapCompanyCurrency,
  );
  const files = (raw.files || raw.Files || [])
    .map(mapCompanyFile)
    .filter(Boolean);
  const id = raw.companyId || raw.id || 0;
  return {
    id,
    companyId: id,
    Code: raw.companyCode || raw.Code || (id ? "C" + id : ""),
    Type: type === "Business" ? "Company" : type,
    Name: raw.accountName || raw.Name || "",
    Customer: raw.customerName || raw.Customer || raw.Director || "",
    Director: raw.customerName || raw.Director || "",
    Mobile: raw.mobile || raw.Mobile || "",
    Address: raw.address || raw.Address || "",
    Country: raw.country || raw.Country || "",
    Email: raw.email || raw.Email || "",
    "Credit limit": raw.creditLimit ?? raw["Credit limit"] ?? "",
    limitCurrency: "USD",
    Status: raw.status === false ? "Inactive" : "Active",
    isDefault: !!raw.isDefault,
    userId: raw.userId || 0,
    Currencies: currencies,
    Beneficiaries: (raw.beneficiaries || raw.Beneficiaries || []).map((row) =>
      mapBeneficiary(row, raw.accountName || raw.Name || ""),
    ),
    attachment: files[0] || raw.attachment || null,
    files,
  };
}

export function companyPayload(company, userId) {
  return {
    companyId: company.id || company.companyId || 0,
    companyCode: company.Code,
    accountType: company.Type === "Business" ? "Company" : company.Type,
    accountName: company.Name,
    customerName: company.Customer || company.Director || company.Name,
    mobile: company.Mobile || "",
    address: company.Address || "",
    country: company.Country || "",
    email: company.Email || "",
    creditLimit: Number(company["Credit limit"]) || 0,
    status: company.Status !== "Inactive",
    isDefault: !!company.isDefault,
    userId: userId || company.userId || 0,
    currencies: (company.Currencies || []).map((row) => currencyPayload(row)),
    files: company.attachment
      ? [filePayload(company.attachment)]
      : (company.files || []).map(filePayload),
  };
}
