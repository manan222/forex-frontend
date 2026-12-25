import { codes } from "../staticData/data.js";
import { activeValues } from "./lists.js";

// Kept apart from lists.js, which data.js itself imports.

// Currency codes for every currency dropdown: the line codes of the Currency
// list, or the built-in codes until that list has values. `current` stays
// selectable. Only ISO style codes work in postings and currency names.
export function currencyCodes(data, current) {
  const listed = activeValues(data, "Currency")
    .map((row) => row.Code.toUpperCase())
    .filter((code) => /^[A-Z]{3}$/.test(code));
  return [
    ...new Set([
      ...(listed.length ? listed : codes),
      ...(current ? [current] : []),
    ]),
  ];
}
