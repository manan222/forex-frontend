import { activeValues, sameList } from "../commonFunctions/lists.js";
import { sameText } from "../commonFunctions/text.js";
import { regions } from "./bicRegions.js";
// The directory supplies routing references only. It cannot verify account ownership.
export const countries = {
  JP: ["Japan", "JPY"],
  CN: ["China", "CNY"],
  HK: ["Hong Kong", "HKD"],
  US: ["United States", "USD"],
  GB: ["United Kingdom", "GBP"],
  AE: ["United Arab Emirates", "AED"],
  IN: ["India", "INR"],
  SG: ["Singapore", "SGD"],
  PK: ["Pakistan", "PKR"],
  DE: ["Germany", "EUR"],
  FR: ["France", "EUR"],
  IT: ["Italy", "EUR"],
  NL: ["Netherlands", "EUR"],
  ES: ["Spain", "EUR"],
  CA: ["Canada", "CAD"],
  AU: ["Australia", "AUD"],
  NZ: ["New Zealand", "NZD"],
  KE: ["Kenya", "KES"],
  TZ: ["Tanzania", "TZS"],
  UG: ["Uganda", "UGX"],
  RW: ["Rwanda", "RWF"],
  ZA: ["South Africa", "ZAR"],
  TR: ["Turkey", "TRY"],
  TH: ["Thailand", "THB"],
  MY: ["Malaysia", "MYR"],
  KR: ["South Korea", "KRW"],
  CH: ["Switzerland", "CHF"],
  SA: ["Saudi Arabia", "SAR"],
  BD: ["Bangladesh", "USD"],
  ID: ["Indonesia", "IDR"],
  TW: ["Taiwan", "TWD"],
  PH: ["Philippines", "PHP"],
  EG: ["Egypt", "EGP"],
  NG: ["Nigeria", "NGN"],
};
const names = new Intl.DisplayNames(["en"], { type: "region" });
const extra = {
  QA: "QAR",
  KW: "KWD",
  BH: "BHD",
  OM: "OMR",
  BR: "BRL",
  MX: "MXN",
  SE: "SEK",
  NO: "NOK",
  DK: "DKK",
  PL: "PLN",
  CZ: "CZK",
  HU: "HUF",
  IL: "ILS",
  GH: "GHS",
  MA: "MAD",
  CL: "CLP",
  CO: "COP",
};
for (const code of regions) {
  countries[code] ??= [
    names.of(code),
    extra[code] ||
      ("AT BE CY EE FI GR HR IE LT LU LV MT PT SI SK MC SM VA ME XK BG"
        .split(" ")
        .includes(code)
        ? "EUR"
        : "USD"),
  ];
}
const countryAlias = { UK: "GB", USA: "US", UAE: "AE" };

// Two-letter ISO code for a Country list row, from its code or its name.
export function isoCountry(row = {}) {
  const code = String(row.Code || "")
    .trim()
    .toUpperCase();
  const name = String(row.Value || "")
    .trim()
    .toUpperCase();
  if (countries[code]) return code;
  if (countryAlias[code]) return countryAlias[code];
  const match = Object.entries(countries).find(
    ([iso, [label]]) =>
      label.toUpperCase() === name ||
      label.toUpperCase() === code ||
      iso === name,
  );
  return match?.[0] || countryAlias[name] || (/^[A-Z]{2}$/.test(code) ? code : "");
}

// Countries from the Country list of values. `current` stays selectable. A demo
// session with no matching list still offers the directory countries.
export function countriesIn(data, current) {
  const rows = activeValues(data, "Country");
  const options = [];
  const seen = new Set();
  for (const row of rows) {
    const code =
      isoCountry(row) ||
      String(row.Code || "")
        .trim()
        .toUpperCase();
    if (!code || seen.has(code)) continue;
    seen.add(code);
    options.push([
      code,
      [
        row.Value || countries[code]?.[0] || row.Code || code,
        countries[code]?.[1] || "",
      ],
    ]);
  }
  if (!options.length && !Array.isArray(data.Lookups))
    return Object.entries(countries);
  if (current && !seen.has(current)) {
    const row = (data["Lists of values"] || []).find(
      (item) =>
        sameList(item.List, "Country") &&
        (sameText(item.Code, current) ||
          sameText(item.Value, current) ||
          isoCountry(item) === current),
    );
    const name = row?.Value || countries[current]?.[0] || current;
    options.push([current, [name, countries[current]?.[1] || ""]]);
  }
  return options;
}

// Name and directory currency of a country chosen from the Country list.
export function countryOf(data, code) {
  if (!code) return;
  return (
    countriesIn(data, code).find(([iso]) => iso === code)?.[1] ||
    countries[code]
  );
}
export const validBic = (s) =>
  /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(s);
export function canonical(s) {
  return s.length === 8 ? s + "XXX" : s;
}
export function bankMatches(rows, code, query) {
  const q = query.trim().toUpperCase();
  if (q.length < 3) return [];
  const result = new Map();
  function add(bic, bank, city, branch) {
    const region = bic.slice(4, 6);
    if (!countries[region] || (code && code !== region)) return;
    const SWIFT = canonical(bic);
    result.set(SWIFT, {
      SWIFT,
      Bank: bank || "",
      City: city || "",
      Branch: branch || (SWIFT.endsWith("XXX") ? "Head office" : ""),
      "Country code": region,
      Country: countries[region][0],
      "Bank address": "",
    });
  }
  if (validBic(q)) add(q);
  for (const row of rows) {
    const [bic, bank] = row;
    if (code && bic.slice(4, 6) !== code) continue;
    if (canonical(bic).startsWith(q) || bank?.toUpperCase().includes(q))
      add(...row);
  }
  const rank = (b) =>
    b.SWIFT === canonical(q) && b.Bank
      ? 0
      : b.SWIFT.startsWith(q)
        ? b.SWIFT.endsWith("XXX")
          ? 1
          : 2
        : 3;
  return [...result.values()].sort((a, b) => rank(a) - rank(b));
}
const cache = new Map();
export function lookupBank(b) {
  const bic = b.SWIFT;
  if (!validBic(bic)) return Promise.resolve(null);
  const cached = cache.get(bic);
  if (cached && cached.until > Date.now()) return cached.request;
  const key = bic.endsWith("XXX") ? bic.slice(0, 8) : bic;
  const request = fetch("https://bicswiftcode.com/api/swift/" + key, {
    signal: AbortSignal.timeout(5500),
    credentials: "omit",
    referrerPolicy: "no-referrer",
  })
    .then(async (response) => {
      if (!response.ok) return null;
      const { ok, data: d } = await response.json();
      if (
        !ok ||
        !d?.bank ||
        canonical(d.code) !== bic ||
        d.countryCode !== b["Country code"]
      )
        return null;
      if (d.status !== "Active") return { ...b, blocked: true };
      return {
        ...b,
        Bank: d.bank,
        City: d.city || b.City,
        Branch: d.branch || b.Branch,
        "Bank address": d.address
          ? [d.address, d.postcode].filter(Boolean).join(", ")
          : "",
        live: true,
      };
    })
    .catch(() => null);
  cache.set(bic, { until: Date.now() + 3600000, request });
  request.then((r) => {
    if (!r) cache.delete(bic);
  });
  return request;
}
