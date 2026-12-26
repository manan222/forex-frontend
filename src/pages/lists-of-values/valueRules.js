import { prompt } from "../../commonFunctions/access.js";
import {
  listUses,
  sameList,
  suggestCode,
  valueProblem,
  valuesOf,
} from "../../commonFunctions/lists.js";
import { sameText } from "../../commonFunctions/text.js";
import { csv } from "../../documents/csv.js";
import { modules } from "../../staticData/data.js";

export const blankValue = { Code: "", Value: "", Status: "Active" };

export const NOT_USED = "Not used yet";

// The pages a new list can be used by.
const users = modules.filter(
  (name) => !["Dashboard", "Lists of values"].includes(name),
);
export const usedByOptions = (data) =>
  users.map((name) => ({ name, label: prompt(data, name) }));

// Where a list is used. Built-in lists have a fixed text. For other lists the
// server keeps the chosen page in `application`, demo data in `listUses`. Lists
// made before that choice existed hold "Management", which is no page.
export function listUse(data, list) {
  const builtIn = Object.keys(listUses).find((name) => sameList(name, list));
  if (builtIn) return listUses[builtIn];
  const page =
    (data.Lookups || []).find((row) => sameText(row.code, list))?.application ||
    data.listUses?.[list];
  return users.includes(page) ? prompt(data, page) : NOT_USED;
}

// Turn an edited value into the row to save. `original` is the row being
// edited, or undefined for a new one. Throws the reason when it is not valid.
export function valueRecord(data, list, edit, original) {
  const Value = edit.Value.trim();
  // Saving without a code uses the suggested one.
  const code = edit.Code?.trim() || (Value && suggestCode(data, list, Value));
  const record = {
    List: list,
    Code: code.toUpperCase(),
    Value,
    Status: edit.Status,
    Order: original
      ? original.Order
      : Math.max(0, ...valuesOf(data, list).map((row) => row.Order)) + 1,
    lookupId: original?.lookupId,
    lineId: original?.lineId,
    ...(original?.system ? { system: true } : {}),
  };
  const problem = valueProblem(data, list, record, original);
  if (problem) throw Error(problem);
  return record;
}

export function exportLists(data, names) {
  csv("Lists-of-values", [
    ["List", "Order", "Code", "Description", "Status", "System"],
    ...names.flatMap((name) =>
      valuesOf(data, name).map((row) => [
        name,
        row.Order,
        row.Code,
        row.Value,
        row.Status,
        row.system ? "Yes" : "No",
      ]),
    ),
  ]);
}
