import { fmt } from "../staticData/data.js";
import { clientName } from "./ledger.js";

export const bands = ["0–7 days", "7–14 days", "14–30 days", "30+ days"];
export const bandIndex = (n) => (n >= 30 ? 3 : n >= 14 ? 2 : n >= 7 ? 1 : 0);
export const amount = (n) => fmt(n / 100, n % 100 ? 2 : 0);
export const signed = (n) =>
  fmt(Math.abs(n) / 100) + (n < 0 ? " Cr" : n > 0 ? " Dr" : "");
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
