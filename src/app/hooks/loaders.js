import {
  getLookup,
  getLookupByCode,
  listChartAccounts,
  listChartByLevel,
  listLookupHeaders,
} from "../../services/deltaApi.js";
import { flattenLookups } from "../../services/mappers.js";
import { markLookupRows } from "../../commonFunctions/lists.js";
import { sameText } from "../../commonFunctions/text.js";
import { mergeAccounts, mergeLookupHeaders } from "../records.js";

// The list opened first on the Lists of values page, by preference.
const firstLists = [
  "Account type",
  "Bank type",
  "Payment mode",
  "Status",
  "Country",
  "City",
  "Gender",
];

// Load the list headers, then the values of the first list only. The others
// load when they are opened.
export async function loadLookups() {
  const rows = await listLookupHeaders();
  const byCode = (code) => rows.find((row) => sameText(row.code, code));
  const first = firstLists.map(byCode).find(Boolean) || rows[0];
  if (!first?.id) return rows;
  const detail = await getLookup(first.id);
  return rows.map((row) => (row.id === detail.id ? detail : row));
}

// Read lists by name for the dropdowns. A list that is not created yet, or that
// fails to load, must not keep the form closed: lov() has choices for that.
export async function readLookups(names, onError) {
  const loaded = await Promise.all(
    names.map(async (name) => {
      try {
        const lookup = await getLookupByCode(name);
        return { ...lookup, code: lookup.code || name };
      } catch (err) {
        if (err.status === 401) throw err;
        if (err.status === 404) return { code: name, lines: [], missing: true };
        onError(err);
        return null; // Keep the values read earlier.
      }
    }),
  );
  return loaded.filter(Boolean);
}

// Workspace changes that put loaded lists over the earlier copies.
export function lookupChanges(current, loaded) {
  const gone = (row) =>
    loaded.some((lookup) => lookup.missing && sameText(lookup.code, row.code));
  const Lookups = mergeLookupHeaders(
    (current.Lookups || []).filter((row) => !gone(row)),
    loaded.filter((lookup) => !lookup.missing),
  );
  return {
    Lookups,
    "Lists of values": markLookupRows(flattenLookups(Lookups)),
  };
}

export async function loadChart(withRoots) {
  const [rows, roots] = await Promise.all([
    listChartAccounts(),
    withRoots ? listChartByLevel(1) : [],
  ]);
  return mergeAccounts(rows, roots);
}
