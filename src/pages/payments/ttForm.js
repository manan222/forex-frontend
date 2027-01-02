import { accountLabel, dateKey, fmt } from "../../staticData/data.js";
import { currencyCodes } from "../../commonFunctions/currencies.js";
import { activeValues, sameList } from "../../commonFunctions/lists.js";
import { sameText } from "../../commonFunctions/text.js";
import {
  beneficiaryDetails,
  remitterBankOf,
  remitterFields,
} from "../../commonFunctions/tt.js";
import {
  countries,
  countriesIn,
  countryOf,
  isoCountry,
} from "../../services/banks.js";

export function sendCurrencies(data, current) {
  return currencyCodes(data, current);
}

// Cents to text, e.g. "USD 1,000.00".
export const centsText = (n, currency = "USD") =>
  Number.isFinite(n) ? currency + " " + fmt(n / 100) : "—";

export const isPeriodOpen = (data, date) =>
  (data.Calendar[date.slice(0, 7)] || "Open") === "Open";

// The server keeps only the id of the beneficiary. Add the bank details from the
// company's list, so the authoriser can check where the money goes. An approved
// payment is left as it is: the details can have changed since.
export function withBeneficiary(record, data) {
  if (!record.id || record.recipientBank || record.status === "Approved")
    return record;
  const saved = data.Beneficiaries.find(
    (b) => b.Company === record.company && b.Name === record.beneficiary,
  );
  return saved ? { ...record, ...beneficiaryDetails(saved) } : record;
}

// Field naming used across TT records: `target` is the currency the client
// sends, `currency` is the one the beneficiary receives, and `rate` is the
// number of `target` units per one unit of `currency`. The form shows the
// opposite direction, "1 UGX = … JPY".
export function initialPayment(record, data) {
  if (!record.id)
    return {
      type: "TT payment",
      date: dateKey(),
      currency: "",
      destination: "",
      target: "UGX",
      mode: "Cash",
      fee: "",
      rate: "",
      internalRate: "",
    };
  const saved = data.Beneficiaries.find(
    (b) => b.Company === record.company && b.Name === record.beneficiary,
  );
  const country = record.recipientCountry || saved?.Country;
  // A guess is not shown as fact: the user chooses the currency.
  const target = record.targetUnsure ? "" : record.target;
  return {
    ...record,
    // Server payments store the country name; the form works with its code.
    destination: destinationOf(data, record, country),
    target,
    internalRate: record.internalRate ?? (target === "USD" ? 1 : ""),
  };
}

export const initialSendAmount = (record) =>
  record.id && Number(record.amount) > 0 && Number(record.rate) > 0
    ? +(Number(record.amount) * Number(record.rate)).toFixed(2)
    : "";

// The rate as shown to the user: receiving units per one sent unit.
export function shownRate(payment) {
  if (payment.currency && payment.currency === payment.target) return 1;
  return Number(payment.rate) > 0
    ? +(1 / Number(payment.rate)).toFixed(12)
    : "";
}

// What the beneficiary receives for a sent amount. The yen has no cents.
export const receiveAmount = (sent, shown, currency) =>
  Number(sent) > 0 && Number(shown) > 0
    ? +(Number(sent) * Number(shown)).toFixed(currency === "JPY" ? 0 : 2)
    : "";

const holds = (company, currency) =>
  !(company?.Currencies || []).length ||
  company.Currencies.some((x) => x.currency === currency);

export const eligibleCompanies = (data, currency) =>
  data.Companies.filter((company) => holds(company, currency));

// One debit account per company and currency. The dropdown shows
// "(CCY) Company name" and carries CompanyCurrencies.AccountId as its value, so
// the client ledger account is chosen outright rather than inferred from a name.
// A company read without its currency lines has no account id yet; it keeps its
// label as the value so the dropdown still names the account.
export const debitAccounts = (data, currency) =>
  (data.Companies || []).flatMap((company) => {
    const wallets = company.Currencies?.length
      ? company.Currencies
      : [{ currency: currency || "USD" }];
    return wallets.map((wallet) => {
      const label = accountLabel(company.Name, wallet.currency);
      return {
        value: wallet.accountId ? String(wallet.accountId) : label,
        label,
        accountId: wallet.accountId || 0,
        company: company.Name,
        currency: wallet.currency,
      };
    });
  });

// The debit account of a payment, by the company and currency it was saved with.
export const debitAccountOf = (data, record) =>
  debitAccounts(data, record.target).find(
    (account) =>
      account.company === record.company && account.currency === record.target,
  );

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
export const hasCountryCurrencies = (data) =>
  countryCurrencyRows(data).length > 0;

// Currencies mapped to a country by the CountryCurrency list, in list order.
export function countryCurrencies(data, destination) {
  if (!destination) return [];
  const keys = countryKeys(data, destination);
  const codes = [];
  for (const row of countryCurrencyRows(data)) {
    const [country, currency] = countryCurrencyPair(row);
    if (currency && keys.has(upper(country))) codes.push(currency);
  }
  return [...new Set(codes)];
}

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
  if (hasCountryCurrencies(data)) {
    const listed = countryCurrencies(data, destination);
    if (!listed.length) return current ? [current] : [];
    return current && !listed.includes(current) ? [...listed, current] : listed;
  }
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

function destinationOf(data, record, countryName) {
  const options = countriesIn(
    data,
    record.destination || record.countryCode || "",
  );
  const wanted = [record.destination, record.countryCode, countryName].filter(
    Boolean,
  );
  const match = options.find(([code, [name]]) =>
    wanted.some((value) => sameText(value, code) || sameText(value, name)),
  );
  return match?.[0] || record.countryCode || record.destination || "";
}

// Apply one field change and clear every value that depended on the old one.
export function changePayment(payment, key, value, data) {
  const next = { ...payment, [key]: value };
  const currencyChanged = ["destination", "currency", "target"].includes(key);
  if (key === "destination") {
    const offered = receivingCurrencies(data, value);
    next.currency = offered[0] || "";
  }
  // An account not yet open on a new transaction date cannot remit it. The
  // remitter is chosen by its GL account, so that is what is checked.
  if (key === "date" && !remitterBankOf(data, payment, value))
    Object.assign(next, remitterFields(null));
  if (["destination", "company", "currency"].includes(key))
    next.beneficiary = "";
  // Choosing the currency of a saved payment that has none keeps its amounts.
  if (currencyChanged && !(key === "target" && !payment.target)) {
    next.amount = "";
    next.rate = next.target === next.currency ? 1 : "";
    next.fee = "";
  }
  if (key === "target") {
    next.internalRate = value === "USD" ? 1 : "";
    // The chosen client may have no account in the new currency.
    const company = data.Companies.find((c) => c.Name === payment.company);
    if (company && !holds(company, value)) {
      next.company = "";
      next.beneficiary = "";
    }
  }
  return next;
}
