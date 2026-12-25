// Columns of the form and report register: record key and heading.
export const columns = [
  ["Prompt", "Prompt"],
  ["Name", "Form name"],
  ["Trans type", "Trans type"],
  ["Type", "Form type"],
  ["Application", "Application"],
  ["Linked", "Linked"],
  ["Status", "Status"],
];

const contains = (row, filters, key) =>
  String(row[key] || "")
    .toLowerCase()
    .includes((filters[key] || "").trim().toLowerCase());
const active = (row) => row.Status !== "Inactive";
export const promptOf = (row) => row.Prompt || row.Name || "";

// Rows that match every filter, sorted by prompt. An empty filter matches all.
export function registerRows(list, filters, descending) {
  return list
    .filter(
      (row) =>
        contains(row, filters, "Prompt") &&
        contains(row, filters, "Name") &&
        contains(row, filters, "Trans type") &&
        (!filters.Type || row.Type === filters.Type) &&
        (!filters.Application || row.Application === filters.Application) &&
        (!filters.Linked || (row.Linked || "No") === filters.Linked) &&
        (!filters.Status || (filters.Status === "Yes") === active(row)),
    )
    .sort(
      (a, b) =>
        (descending ? -1 : 1) * promptOf(a).localeCompare(promptOf(b)),
    );
}
