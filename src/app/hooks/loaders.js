import {
  getLookup,
  getLookupByCode,
  listChartAccounts,
  listChartByLevel,
  listLookupChoices,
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

// The code each dropdown list has on the server, where it differs from its name
// here. A list found under another code is remembered until the page reloads.
const listCodes = {
  "Account type": "Account Type",
  "Bank type": "BankType",
  "Bank use": "BankUser",
  "Form type": "FormType",
  "Payment mode": "PaymentMode",
  "Yes no": "YesNo",
  Application: "Application",
  "Trans type": "TransType",
  "Period status": "PeriodStatus",
};

// The values of a list, or null when the server has none under this code.
async function valuesByCode(code) {
  try {
    const lookup = await getLookupByCode(code);
    return lookup.lines.length ? { ...lookup, code } : null;
  } catch (err) {
    if (err.status === 400 || err.status === 404) return null;
    throw err;
  }
}

// Read lists for the dropdowns, each with one GenericList request. The list
// headers are read only when a list has no values under its usual code, to find the
// one it was renamed to: from GenericList for a `workspace` form, else from Lookup.
// A list that is empty, not created yet or fails to load does not keep the form
// closed, but the user is told why its dropdown has no choices.
export async function readLookups(
  names,
  onError,
  workspace = false,
  optional = false,
) {
  let headers = null; // One request, shared by the lists that need it.
  async function headerOf(name) {
    headers ||= workspace ? listLookupChoices() : listLookupHeaders();
    const rows = await headers;
    return (
      rows.find((row) => sameText(row.code, name)) ||
      rows.find((row) => sameList(row.code, name))
    );
  }
  async function read(name) {
    const usual = listCodes[name] || name;
    try {
      let lookup = await valuesByCode(usual);
      if (!lookup) {
        const header = await headerOf(name);
        const code = header?.code;
        if (code && code !== usual) lookup = await valuesByCode(code);
        if (lookup) listCodes[name] = code;
        // GenericList can have no values for a list that Lookup does hold.
        else if (header?.id && !workspace) {
          const saved = await getLookup(header.id);
          if (saved.lines.length) lookup = { ...saved, code };
        }
      }
      if (!lookup) {
        if (!optional) {
          const text =
            " list has no values. Add them on the Lists of values page.";
          onError(Error("The " + name + text));
        }
        return { code: usual, lines: [], missing: true };
      }
      // Without line ids the Lists of values page must read the list itself.
      return { ...lookup, detailed: lookup.lines.every((line) => line.lineId) };
    } catch (err) {
      if (err.status === 401) throw err;
      onError(err);
      return null; // Keep the values read earlier.
    }
  }
  return (await Promise.all(names.map(read))).filter(Boolean);
}

// Workspace changes that put loaded lists over the earlier copies. For a form, a
// copy under another spelling ("Payment mode" for "PaymentMode") goes, or the
// dropdown would show its values instead. The Lists of values page passes
// `keepAlike`: there they are two lists, and both stay on screen.
export function lookupChanges(current, loaded, keepAlike = false) {
  const gone = (row) =>
    loaded.some((lookup) =>
      sameText(lookup.code, row.code)
        ? lookup.missing
        : !keepAlike && !lookup.missing && sameList(lookup.code, row.code),
    );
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
