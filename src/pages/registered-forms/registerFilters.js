// Fields of each type: record key and label. The table and the dialog both show
// them in this order. A report has no transaction type, and only a report can be
// linked to a form. A value that is not shown is saved as it was.
const fields = {
  Form: [
    ["Name", "Form name"],
    ["Prompt", "Prompt"],
    ["Trans type", "Trans type"],
    ["Application", "Application"],
    ["Status", "Status"],
  ],
  Report: [
    ["Name", "Report name"],
    ["Prompt", "Display name"],
    ["Application", "Application"],
    ["Linked", "Linked to form"],
    ["Status", "Status"],
  ],
};
export const fieldsFor = (type) => fields[type];

const contains = (row, filters, key) =>
  String(row[key] || "")
    .toLowerCase()
    .includes((filters[key] || "").trim().toLowerCase());
export const promptOf = (row) => row.Prompt || row.Name || "";

// Rows that match every filter, sorted by prompt. An empty filter matches all.
export function registerRows(list, filters, descending) {
  return list
    .filter(
      (row) =>
        contains(row, filters, "Prompt") &&
        contains(row, filters, "Name") &&
        contains(row, filters, "Trans type") &&
        (!filters.Application || row.Application === filters.Application) &&
        (!filters.Linked || (row.Linked || "No") === filters.Linked) &&
        (!filters.Status ||
          (row.Status === "Inactive" ? "Inactive" : "Active") ===
            filters.Status ||
          row.Status === filters.Status),
    )
    .sort(
      (a, b) => (descending ? -1 : 1) * promptOf(a).localeCompare(promptOf(b)),
    );
}
