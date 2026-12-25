import { canonical, countriesIn, validBic } from "../../services/banks.js";

export const emptyBank = {
  SWIFT: "",
  Bank: "",
  Branch: "",
  City: "",
  "Bank address": "",
  "Country code": "",
  Country: "",
};

export const countryOptions = (data, current) =>
  countriesIn(data, current).sort((a, b) => a[1][0].localeCompare(b[1][0]));

const required = [
  "Name",
  "City",
  "Bank",
  "Branch",
  "Account number",
  "Company",
  "Currency",
];
const lower = (text) => String(text || "").toLowerCase();

// Returns a message, or "" when the beneficiary can be saved. `record` is the
// one being edited, which must not clash with itself.
export function beneficiaryProblem(values, record, list) {
  // Letters 5 and 6 of a SWIFT code are the bank's country.
  if (
    !validBic(values.SWIFT) ||
    values.SWIFT.slice(4, 6) !== values["Country code"]
  )
    return "Check the bank country and SWIFT code.";
  if (required.some((key) => !values[key]))
    return "Complete the beneficiary and receiving bank details.";
  const taken = list.some(
    (other) =>
      other !== record &&
      !(record?.id && other.id === record.id) &&
      other.Company === values.Company &&
      (lower(other.Name) === lower(values.Name) ||
        (canonical(other.SWIFT) === canonical(values.SWIFT) &&
          other["Account number"] === values["Account number"])),
  );
  return taken
    ? "This client already has a beneficiary with that name or bank account."
    : "";
}
