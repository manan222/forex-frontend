export function mapBeneficiary(raw = {}, company = "") {
  return {
    id: raw.beneficiaryId || raw.id || 0,
    Name: raw.beneficiaryName || raw.Name || raw.name || "",
    Company: company || raw.Company || raw.companyName || "",
    Country: raw.beneficiaryCountry || raw.country || raw.Country || "",
    "Country code": raw.countryCode || raw["Country code"] || "",
    City: raw.city || raw.City || "",
    Address: raw.beneficiaryAddress || raw.Address || "",
    Currency: raw.beneficiaryCurrency || raw.Currency || raw.currency || "",
    "Account number":
      raw.accountNumber || raw["Account number"] || raw.iban || raw.IBAN || "",
    IBAN: raw.iban || raw.IBAN || "",
    SWIFT: raw.swiftCode || raw.SWIFT || "",
    Bank: raw.bankName || raw.Bank || "",
    Branch: raw.branch || raw.Branch || "",
    "Bank address": raw.bankAddress || raw["Bank address"] || "",
    Status: raw.status || "Active",
    companyId: raw.companyId || raw.headerId || 0,
  };
}

export function beneficiaryPayload(row) {
  return {
    beneficiaryId: row.id || 0,
    beneficiaryCountry: row.Country,
    bankName: row.Bank,
    swiftCode: row.SWIFT,
    country: row.Country,
    countryCode: row["Country code"] || "",
    city: row.City,
    branch: row.Branch,
    bankAddress: row["Bank address"],
    beneficiaryName: row.Name,
    beneficiaryCurrency: row.Currency,
    accountNumber: row["Account number"],
    iban: row.IBAN || row["Account number"] || "",
    status: row.Status || "Active",
  };
}
