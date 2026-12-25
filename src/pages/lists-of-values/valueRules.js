import { suggestCode, valueProblem, valuesOf } from "../../commonFunctions/lists.js";
import { csv } from "../../documents/csv.js";

export const blankValue = { Code: "", Value: "", Status: "Active" };

export const sameName = (a, b) =>
  String(a || "").toLowerCase() === String(b || "").toLowerCase();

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
