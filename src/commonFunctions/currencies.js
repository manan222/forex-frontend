import { codes } from "../staticData/data.js";
import { activeValues } from "./lists.js";

// Kept apart from lists.js, which data.js itself imports.

// Currency codes for every currency dropdown: the line codes of the Currency
// list on the server. Only a demo session, which has no Lookup API, falls back
// to the built-in codes. `current` stays selectable. Only ISO style codes work
// in postings and currency names.
export function currencyCodes(data, current) {
  const listed = activeValues(data, "Currency")
    .map((row) => row.Code.toUpperCase())
    .filter((code) => /^[A-Z]{3}$/.test(code));
  const demo = !Array.isArray(data.Lookups);
  return [
    ...new Set([
      ...(demo && !listed.length ? codes : listed),
      ...(current ? [current] : []),
    ]),
  ];
}
