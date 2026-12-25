import { dateKey } from "../../staticData/data.js";
import {
  openingProblem,
  openingRate,
} from "../opening-balances/openingRate.js";

export const newBank = () => ({
  Currency: "USD",
  "Bank type": "Bank",
  Use: "Transfer",
  "Opening date": dateKey(),
  "Opening balance": 0,
  usdRate: 1,
  "Display on reports": "Yes",
  "Operating unit": "Head office",
  Status: "Active",
});

// Server records can miss fields the form requires. Fill them for editing.
export const editableBank = (row) => ({
  ...row,
  "Operating unit": row["Operating unit"] || "Head office",
  "Opening date": row["Opening date"] || dateKey(),
  "GL code": row["GL code"] || "0000",
  usdRate: openingRate(row),
});

const unique = ["Bank code", "Account number", "GL code", "Name"];
const required = [
  ...unique,
  "Short name",
  "Account title",
  "Operating unit",
];
const text = (value) => String(value ?? "").trim();

// Returns a message, or "" when the bank can be saved. `row` is the bank being
// edited, which must not clash with itself.
export function bankProblem(bank, row, banks) {
  const others = banks.filter(
    (other) => other !== row && !(row.id && other.id === row.id),
  );
  const taken = unique.find((key) =>
    others.some(
      (other) =>
        text(bank[key]) &&
        text(other[key]).toLowerCase() === text(bank[key]).toLowerCase(),
    ),
  );
  if (taken) return taken + " must be unique";
  return (
    openingProblem(+bank["Opening balance"], bank.usdRate) ||
    (required.some((key) => !text(bank[key]))
      ? "Complete all bank details and enter a positive exchange rate."
      : "")
  );
}
