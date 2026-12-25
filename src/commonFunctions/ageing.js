import { ago, rates, fmt } from "../staticData/data.js";
import { scenario, clientName, bankName } from "./ledger.js";

export const bands = ["0–7 days", "7–14 days", "14–30 days", "30+ days"];
export const bandIndex = (n) => (n >= 30 ? 3 : n >= 14 ? 2 : n >= 7 ? 1 : 0);
export const amount = (n) => fmt(n / 100, n % 100 ? 2 : 0);
export const signed = (n) =>
  fmt(Math.abs(n) / 100) + (n < 0 ? " Cr" : n > 0 ? " Dr" : "");
const examples = [
  [
    "Victoria Logistics",
    "Uganda",
    "UGX",
    [
      [42, 5200000],
      [27, 1200000],
      [11, -1800000],
      [4, 950000],
    ],
  ],
  [
    "Lakeview Imports",
    "Kenya",
    "USD",
    [
      [30, 1200],
      [16, -450],
      [7, 300],
    ],
  ],
  [
    "Equator Foods",
    "Uganda",
    "UGX",
    [
      [21, 3400000],
      [13, -850000],
    ],
  ],
  [
    "Kivu Supplies",
    "Rwanda",
    "UGX",
    [
      [14, 1800000],
      [5, -400000],
    ],
  ],
  [
    "Summit Hardware",
    "Uganda",
    "UGX",
    [
      [11, 2450000],
      [3, -650000],
    ],
  ],
  [
    "Coastal Freight",
    "Tanzania",
    "USD",
    [
      [39, 500],
      [9, -500],
      [6, 280],
    ],
  ],
  [
    "Jinja Textiles",
    "Uganda",
    "UGX",
    [
      [55, 1500000],
      [32, -1500000],
    ],
  ],
];
export const ageingBook = {
  ...scenario,
  Companies: [
    ...scenario.Companies,
    ...examples.map(([Name, Country], i) => ({
      Name,
      Country,
      Code: "AR0" + (i + 1),
      "Credit limit": 10000000 / 3800,
      limitCurrency: "USD",
      Currencies: [],
    })),
  ],
  vouchers: [
    ...scenario.vouchers,
    ...examples.flatMap(([name, , currency, items], i) =>
      items.map(([age, value], j) => {
        const client = clientName(name),
          control = bankName("Absa");
        return {
          id: "AR-" + (101 + i) + "-" + (j + 1),
          date: ago(age),
          debit: value > 0 ? client : control,
          credit: value > 0 ? control : client,
          currency,
          amount: Math.abs(value),
          usdRate: currency === "USD" ? 1 : 3800,
          note: value > 0 ? "Payment on account" : "Client collection",
        };
      }),
    ),
  ],
};
// Keep subledgers separate. Credits consume the oldest open amounts first.
// Both lists use integer hundredths to match the ledger's closing figures.
function age(lines, key, to) {
  let credits = 0;
  for (const l of lines) if (l[key] < 0) credits -= l[key];
  const buckets = [0, 0, 0, 0];
  let oldest = null;
  for (const l of lines) {
    if (l[key] <= 0) continue;
    const used = Math.min(credits, l[key]);
    credits -= used;
    const open = l[key] - used;
    if (!open) continue;
    const days = Math.round((Date.parse(to) - Date.parse(l.date)) / 86400000);
    oldest ??= days;
    buckets[bandIndex(days)] += open;
  }
  return { buckets, oldest };
}
export function statements(companies, lines, from, to) {
  const grouped = new Map();
  for (const l of lines) {
    if (!l.account.startsWith("Client · ") || l.date > to) continue;
    const list = grouped.get(l.account) || [];
    list.push(l);
    grouped.set(l.account, list);
  }
  return companies.map((c) => {
    const entries = grouped.get(clientName(c.Name)) || [];
    const currencies = [...new Set(entries.map((l) => l.currency))];
    const accounts = currencies.map((currency) => {
      const all = entries.filter((l) => l.currency === currency);
      let balance = 0,
        usd = 0,
        opening = 0,
        openingUsd = 0;
      const movements = [];
      for (const l of all) {
        balance += l.units;
        usd += l.usd;
        if (l.date < from) {
          opening = balance;
          openingUsd = usd;
        } else movements.push({ ...l, balance, carrying: usd });
      }
      const { buckets, oldest } = age(all, "usd", to);
      return {
        currency,
        opening,
        openingUsd,
        balance,
        usd,
        movements,
        buckets,
        oldest,
        original: age(all, "units", to).buckets,
      };
    });
    return {
      name: c.Name,
      code: c.Code,
      country: c.Country || "Unspecified",
      from,
      to,
      accounts,
    };
  });
}
