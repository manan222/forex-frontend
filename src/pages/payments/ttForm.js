import { accountLabel, dateKey, fmt } from "../../staticData/data.js";
import { currencyCodes } from "../../commonFunctions/currencies.js";
import { sameList } from "../../commonFunctions/lists.js";
import { sameText } from "../../commonFunctions/text.js";
import { beneficiaryDetails, remitterNames } from "../../commonFunctions/tt.js";
import { countries, countriesIn, countryOf } from "../../services/banks.js";

export function sendCurrencies(data, current) {
  return currencyCodes(data, current);
}

// Cents to text, e.g. "USD 1,000.00".
export const centsText = (n, currency = "USD") =>
  Number.isFinite(n) ? currency + " " + fmt(n / 100) : "—";

const defaultRemitters = [
  "Delta Forex Bureau Limited",
  "Delta Trading Limited",
];
export const senderOptions = (data, date) => [
  ...new Set([...defaultRemitters, ...remitterNames(data, date)]),
];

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

// One debit account per company and currency.
export const debitAccounts = (data, currency) =>
  (data.Companies || []).flatMap((company) => {
    const wallets = company.Currencies?.length
      ? company.Currencies
      : [{ currency: currency || "USD" }];
    return wallets.map((wallet) => ({
      value: accountLabel(company.Name, wallet.currency),
      company: company.Name,
      currency: wallet.currency,
    }));
  });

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

// Currencies of a country from the CountryCurrency list. A line can store the
// country as its code or description, and the currency as the other field.
export function countryCurrencies(data, destination) {
  if (!destination) return [];
  const name = countryOf(data, destination)?.[0] || "";
  const rows = (data["Lists of values"] || []).filter((row) =>
    sameList(row.List, "CountryCurrency"),
  );
  const codes = [];
  for (const row of rows) {
    if (row.Status === "Inactive") continue;
    const code = String(row.Code || "").trim();
    const value = String(row.Value || "").trim();
    const countryMatch =
      sameText(code, destination) ||
      sameText(value, destination) ||
      sameText(code, name) ||
      sameText(value, name);
    if (!countryMatch) continue;
    const currency = currencyCode(code) || currencyCode(value);
    if (currency) codes.push(currency);
  }
  return [...new Set(codes)];
}

// Currencies offered for a destination: CountryCurrency when it has rows for
// that country, otherwise the Currency list. A saved currency stays selectable.
export function receivingCurrencies(data, destination, current) {
  if (!destination) return [];
  const listed = countryCurrencies(data, destination);
  const offered = listed.length ? listed : currencyCodes(data, current);
  return [
    ...new Set([
      ...offered,
      ...data.Beneficiaries.filter((b) => isIn(b, destination, data)).map(
        (b) => b.Currency,
      ),
      current,
    ]),
  ].filter(
    (code) =>
      code &&
      (code === current || listed.includes(code) || isListed(data, code)),
  );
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
  if (key === "date" && !senderOptions(data, value).includes(payment.sender))
    next.sender = "";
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
