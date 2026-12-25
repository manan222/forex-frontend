import { csv } from "../../documents/csv.js";

export function exportChart(accounts) {
  const sorted = [...accounts].sort((a, b) =>
    a.Code.localeCompare(b.Code, "en", { numeric: true }),
  );
  csv("Chart-of-accounts", [
    ["Level", "Code", "Name", "Nature", "Parent", "Status"],
    ...sorted.map((account) => [
      account.Level,
      account.Code,
      account.Name,
      account.Nature,
      account.Parent,
      account.Status || "Active",
    ]),
  ]);
}
