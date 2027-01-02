import { countries, countryOf, isoCountry } from "../services/banks.js";
import { currencyCodes } from "./currencies.js";
import { activeValues, sameList } from "./lists.js";
import { sameText } from "./text.js";

// Which currencies a country is paid in, by the CountryCurrency list of values.
// Used by TT payments and beneficiaries.

// A server session offers only currencies of the Currency list.
const isListed = (data, code) =>
  !Array.isArray(data.Lookups) || currencyCodes(data).includes(code);

// Whether a beneficiary is in the country with this code. The server can store
// the country as a name or as a code.
export const isIn = (beneficiary, code, data) =>
  [countryOf(data, code)?.[0], countries[code]?.[0], code].some((name) =>
    sameText(name, beneficiary.Country),
  );

const currencyCode = (value) => {
  const code = String(value || "")
    .trim()
    .toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : "";
};

const upper = (value) =>
  String(value ?? "")
    .trim()
    .toUpperCase();

// Every spelling the Country list holds for a destination: the two-letter code
// the dropdown works with, the line code as it was entered, and the
// description. A CountryCurrency line may name the country by any of them, so
// a Country list that uses its own codes, such as BNG for Bangladesh, still
// matches a CountryCurrency line that uses the ISO code.
function countryKeys(data, destination) {
  const wanted = upper(destination);
  const keys = new Set([wanted]);
  for (const row of activeValues(data, "Country")) {
    if ((isoCountry(row) || upper(row.Code)) !== wanted) continue;
    if (upper(row.Code)) keys.add(upper(row.Code));
    if (upper(row.Value)) keys.add(upper(row.Value));
  }
  if (countries[wanted]) keys.add(upper(countries[wanted][0]));
  return keys;
}

// Split a CountryCurrency line into its country and its currency. The list
// stores the currency as the line code and the country as the description.
// A line entered the other way round is still read, because only one side of
// the pair can be a three-letter currency code.
function countryCurrencyPair(row) {
  const code = String(row.Code || "").trim();
  const value = String(row.Value || "").trim();
  if (currencyCode(code)) return [value, currencyCode(code)];
  if (currencyCode(value)) return [code, currencyCode(value)];
  return ["", ""];
}

const countryCurrencyRows = (data) =>
  (data["Lists of values"] || []).filter(
    (row) => sameList(row.List, "CountryCurrency") && row.Status !== "Inactive",
  );

// Whether the CountryCurrency list is set up at all. When it holds no rows
// nothing can be mapped, so the mapping cannot decide the dropdown and the
// Currency list stands in. A demo session has no such list either.
const hasCountryCurrencies = (data) => countryCurrencyRows(data).length > 0;

// Currencies mapped to a country by the CountryCurrency list, in list order.
function countryCurrencies(data, destination) {
  if (!destination) return [];
  const keys = countryKeys(data, destination);
  const codes = [];
  for (const row of countryCurrencyRows(data)) {
    const [country, currency] = countryCurrencyPair(row);
    if (currency && keys.has(upper(country))) codes.push(currency);
  }
  return [...new Set(codes)];
}

// The mapped currencies, and the one already on a saved record.
function mappedCurrencies(data, destination, current) {
  const listed = countryCurrencies(data, destination);
  return current && !listed.includes(current) ? [...listed, current] : listed;
}

// Currencies offered for a beneficiary account in a country. A server session
// offers only the mapped ones, also when the CountryCurrency list could not be
// read: showing every currency would look like a real choice.
export const accountCurrencies = (data, country, current) =>
  country && Array.isArray(data.Lookups)
    ? mappedCurrencies(data, country, current)
    : receivingCurrencies(data, country, current);

// Currencies offered for a destination. Once the CountryCurrency list exists it
// decides the dropdown on its own: a country it does not map offers nothing, so
// the form cannot send a currency the bureau does not pay out there. Only the
// currency already on a saved payment is kept beyond the mapping, so an
// existing record stays editable. Without the list, which is the case in a demo
// session and on a server where it has not been filled in, the Currency list
// and the currencies of the beneficiaries in that country stand in, otherwise
// no payment could be entered at all.
export function receivingCurrencies(data, destination, current) {
  if (!destination) return [];
  if (hasCountryCurrencies(data))
    return mappedCurrencies(data, destination, current);
  return [
    ...new Set([
      ...currencyCodes(data, current),
      ...data.Beneficiaries.filter((b) => isIn(b, destination, data)).map(
        (b) => b.Currency,
      ),
      current,
    ]),
  ].filter((code) => code && (code === current || isListed(data, code)));
}
