import { dateKey } from "../../staticData/data.js";

// Next free customer code. Codes can have gaps, so skip the ones in use.
export function nextCompanyCode(companies) {
  const used = new Set(
    companies.map((company) => String(company.Code || "").toUpperCase()),
  );
  const code = (n) => "DELTA-CUST-" + String(n).padStart(3, "0");
  let n = companies.length + 1;
  while (used.has(code(n))) n++;
  return code(n);
}

// Older demo credit limits were saved in shillings. 3,675.5 was the shilling
// rate per USD they were saved with.
function creditLimitUsd(company) {
  const limit = company["Credit limit"];
  const empty = limit === null || limit === undefined || limit === "";
  return empty || company.limitCurrency === "USD"
    ? limit
    : +(limit / 3675.5).toFixed(2);
}
// "Business" is the older name of the Company account type.
export const accountType = (type) => (type === "Business" ? "Company" : type);

export const initialCompany = (row, companies) => ({
  ...row,
  Type: accountType(row.Type),
  Customer: row.Customer || row.Director || "",
  "Credit limit": creditLimitUsd(row),
  limitCurrency: "USD",
  Code: row.Code || nextCompanyCode(companies),
  "Opening date": row["Opening date"] || dateKey(),
  Currencies: row.Currencies || [],
  files: row.files || [],
  attachment: row.attachment || row.files?.[0] || null,
});

const required = ["Name", "Customer", "Address", "Country", "Mobile", "Type"];

// Returns a message, or "" when the company can be saved. Whether an account
// name may repeat is the server's decision, so it is not checked here.
export function companyProblem(company) {
  if (required.some((key) => !company[key]))
    return "Complete all required customer details.";
  if (
    !/^[+()\d. -]+$/.test(company.Mobile) ||
    company.Mobile.replace(/\D/g, "").length < 6
  )
    return "Enter a valid mobile number.";
  if (!company.Currencies.length) return "Select at least one currency.";
  return "";
}
