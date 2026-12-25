import { activeValues } from "../commonFunctions/lists.js";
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
// [code, [name, currency]] of the countries in the Country list, matched by ISO
// code or by name. `current` stays selectable. Only a demo session, which has no
// Lookup API, offers all of them when none match.
export function countriesIn(data, current) {
  const listed = new Set(
    activeValues(data, "Country").flatMap((row) => [
      row.Code.toUpperCase(),
      row.Value.toUpperCase(),
    ]),
  );
  const inList = ([code, [name]]) =>
    listed.has(code) || listed.has(name.toUpperCase());
  const all = Object.entries(countries);
  if (!Array.isArray(data.Lookups) && !all.some(inList)) return all;
  return all.filter((row) => inList(row) || row[0] === current);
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
