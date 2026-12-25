import {
  ensureLookupSeeds,
  getLookup,
  listChartAccounts,
  listChartByLevel,
  listLookupHeaders,
} from "../../services/deltaApi.js";
import { mergeAccounts } from "../records.js";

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

// Load the list headers, create any missing starter list, then read the values
// of the first list only. The others load when they are opened.
export async function loadLookups(userId) {
  const rows = await ensureLookupSeeds(
    await listLookupHeaders(),
    userId,
    false,
  );
  const byCode = (code) =>
    rows.find(
      (row) => String(row.code || "").toLowerCase() === code.toLowerCase(),
    );
  const first = firstLists.map(byCode).find(Boolean) || rows[0];
  if (!first?.id) return rows;
  const detail = await getLookup(first.id);
  return rows.map((row) => (row.id === detail.id ? detail : row));
}

export async function loadChart(withRoots) {
  const [rows, roots] = await Promise.all([
    listChartAccounts(),
    withRoots ? listChartByLevel(1) : [],
  ]);
  return mergeAccounts(rows, roots);
}
