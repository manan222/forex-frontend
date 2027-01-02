// Published reference rates from Frankfurter: https://frankfurter.dev
// The service is public and needs no key. It is called with plain fetch, not
// the app's API client, so it never receives the sign-in token. Only currency
// codes and dates are sent.
import { ago, dateKey } from "../staticData/data.js";

const address = "https://api.frankfurter.dev/v2/";
const keepFor = 30 * 60 * 1000;
const kept = new Map(); // path -> { at, request }

async function request(path) {
  const response = await fetch(address + path, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(10000),
  });
  if (response.ok) return response.json();
  const error = Error("No exchange rate was returned.");
  // 404 and 422 mean the currency or the date is not covered.
  error.notCovered = [404, 422].includes(response.status);
  throw error;
}

// Rates change a few times a day, so an answer is reused for half an hour. A
// failed request is forgotten, so the next one tries again.
function read(path) {
  const saved = kept.get(path);
  if (saved && Date.now() - saved.at < keepFor) return saved.request;
  const entry = { at: Date.now(), request: request(path) };
  kept.set(path, entry);
  entry.request.catch(() => {
    if (kept.get(path) === entry) kept.delete(path);
  });
  return entry.request;
}

// Latest units per USD for every currency: [{ date, quote, rate }].
export const latestRates = () => read("rates?base=USD");

// Two weeks of units per USD for each code, oldest first.
export async function recentRates(codes) {
  const rows = await read(
    "rates?base=USD&quotes=" + codes.join(",") + "&from=" + ago(14),
  );
  return codes.map((code) => ({
    code,
    days: rows
      .filter((row) => row.quote === code)
      .sort((a, b) => a.date.localeCompare(b.date)),
  }));
}

// Units of `to` for one `from`, on a past date or today.
export function pairRate(from, to, date) {
  const past = date && date < dateKey() ? "?date=" + date : "";
  return read(
    "rate/" + encodeURIComponent(from) + "/" + encodeURIComponent(to) + past,
  );
}

// Two different currency codes and a date that is complete. A date field also
// reports years such as 0002 while the user is still typing.
export const canQuote = (from, to, date) =>
  [from, to].every((code) => /^[A-Z]{3}$/.test(code || "")) &&
  from !== to &&
  (date || "") >= "1999-01-04";
