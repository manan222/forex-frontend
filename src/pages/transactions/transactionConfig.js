import {
  Send,
  ArrowRightLeft,
  ReceiptText,
  Landmark,
  ArrowUpRight,
  ArrowDownLeft,
  HandCoins,
} from "lucide-react";
import { kinds, fmt, modules } from "../../staticData/data.js";

// Transaction kinds each screen lists, by module index. Screens that list
// no transactions have an empty entry.
export const types = Array.from({ length: modules.length }, () => []);
Object.assign(types, {
  0: [0, 1, 2, 3, 4, 5, 6],
  1: [0, 1, 2, 3, 4, 5, 6],
  2: [0, 1],
  3: [2],
  4: [3, 6],
  5: [4],
  6: [2],
  18: [5],
});
export const typeIcons = [
  ArrowDownLeft,
  ArrowUpRight,
  Send,
  ArrowRightLeft,
  ReceiptText,
  HandCoins,
  Landmark,
];
// A dash stands for an amount the server list left out.
export const money = (r) =>
  (r.amount ?? "") === "" ? "—" : r.currency + " " + fmt(r.amount);
export const moduleFor = (t) =>
  modules[types.findIndex((a, i) => i >= 2 && a.includes(kinds.indexOf(t)))];
// Only a draft can be edited, and only with the Edit right of its module.
export const canEditRow = (row, can) =>
  !row.other && row.status === "Draft" && can(moduleFor(row.type), "Edit");
export function nextId(rows) {
  const nums = rows
    .map((r) => +String(r.id || "").replace(/^DF-/, ""))
    .filter((n) => Number.isFinite(n));
  return "DF-" + (1 + Math.max(0, ...nums));
}
