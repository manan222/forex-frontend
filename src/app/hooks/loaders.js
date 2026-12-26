import {
  getLookup,
  getLookupByCode,
  listChartAccounts,
  listChartByLevel,
  listLookupHeaders,
} from "../../services/deltaApi.js";
import { flattenLookups } from "../../services/mappers.js";
import { markLookupRows, sameList } from "../../commonFunctions/lists.js";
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

// Read lists for the dropdowns. GetAll gives the code each list has on the
// server, e.g. "BankType" for "Bank type", and GenericList is asked with exactly
// that code. A list that is empty, not created yet or fails to load does not
// keep the form closed, but the user is told why its dropdown has no choices.
export async function readLookups(names, onError) {
  if (!names.length) return [];
  function noValues(name) {
    const text = " list has no values. Add them on the Lists of values page.";
    onError(Error("The " + name + text));
  }
  async function read(headers, name) {
    const header =
      headers.find((row) => sameText(row.code, name)) ||
      headers.find((row) => sameList(row.code, name));
    if (!header) {
      noValues(name);
      return { code: name, lines: [], missing: true };
    }
    try {
      const { lines } = await getLookupByCode(header.code);
      if (!lines.length) noValues(header.code);
      // Without line ids the Lists of values page must read the list itself.
      const detailed = lines.every((line) => line.lineId);
      return { ...header, lines, detailed };
    } catch (err) {
      if (err.status === 401) throw err;
      if (err.status === 404) noValues(header.code);
      else onError(err);
      return null; // Keep the values read earlier.
    }
  }
  try {
    const headers = await listLookupHeaders();
    const loaded = await Promise.all(names.map((name) => read(headers, name)));
    return loaded.filter(Boolean);
  } catch (err) {
    if (err.status === 401) throw err;
    onError(err);
    return [];
  }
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

// The whole chart. With `withRoots` the first level is also read on its own, so
// the page still opens when only one of the two requests works.
export async function loadChart(withRoots, onError) {
  const requests = [listChartAccounts()];
  if (withRoots) requests.push(listChartByLevel(1));
  const results = await Promise.allSettled(requests);
  const failed = results.filter(({ status }) => status === "rejected");
  if (failed.length === results.length) throw failed[0].reason;
  failed.forEach(({ reason }) => onError(reason));
  const [rows = [], roots = []] = results.map(({ value }) => value);
  return mergeAccounts(rows, roots);
}
