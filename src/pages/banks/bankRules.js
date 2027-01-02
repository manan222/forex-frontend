import { postingAccounts } from "../../commonFunctions/chart.js";
import { isBranchBank } from "../../commonFunctions/lists.js";
import { othersOf } from "../../commonFunctions/others.js";
import { sameText } from "../../commonFunctions/text.js";
import { dateKey } from "../../staticData/data.js";
import {
  openingProblem,
  openingRate,
} from "../opening-balances/openingRate.js";

export const newBank = (use = "TT") => ({
  Currency: "USD",
  "Bank type": "Bank",
  Use: use,
  "Settlement account": "No",
  "Opening date": dateKey(),
  "Opening balance": 0,
  usdRate: 1,
  "Display on reports": "Yes",
  Status: "Active",
});

// Server records can miss fields the form requires. Fill them for editing.
export const editableBank = (row) => ({
  ...row,
  "Settlement account": row["Settlement account"] || "No",
  "Opening date": row["Opening date"] || dateKey(),
  // "0000" stands for no account, so the user has to choose one.
  "GL code": row["GL code"] === "0000" ? "" : row["GL code"] || "",
  usdRate: openingRate(row),
});

// GL code choices in the demo workspace, which has no server list.
export const demoGlAccounts = (data) =>
  postingAccounts(data).map((account) => ({
    value: account.Code,
    label: account.Code + " · " + account.Name,
  }));

// Next code in the demo workspace. In a server session mapBank makes it.
// The demo workspace numbers a bank the way the server does: BKR- for a branch
// (Desk) and BNK- for a bank, each counted within its own prefix.
export function nextBankCode(banks, use) {
  const prefix = isBranchBank({ Use: use }) ? "BKR-" : "BNK-";
  const numbers = banks
    .filter((bank) => String(bank["Bank code"] || "").startsWith(prefix))
    .map((bank) => Number(/(\d+)$/.exec(bank["Bank code"])?.[1]) || 0);
  return prefix + String(Math.max(0, ...numbers) + 1).padStart(3, "0");
}

const unique = ["Account number", "GL code", "Name"];
const required = [...unique, "Short name", "Account title"];
const text = (value) => String(value ?? "").trim();

// Returns a message, or "" when the bank can be saved. `row` is the bank being
// edited, which must not clash with itself. The `server` accepts only a UGX bank
// as the settlement account of a ticket.
export function bankProblem(bank, row, banks, server) {
  if (
    server &&
    bank["Settlement account"] === "Yes" &&
    !sameText(bank.Currency, "UGX")
  )
    return "A settlement account must be in UGX. Change the currency or set Settlement account to No.";
  const others = othersOf(banks, row);
  const taken = unique.find((key) =>
    others.some((other) => text(bank[key]) && sameText(other[key], bank[key])),
  );
  if (taken) return taken + " must be unique";
  return (
    // Without a balance there is nothing to convert.
    (+bank["Opening balance"]
      ? openingProblem(+bank["Opening balance"], bank.usdRate)
      : "") ||
    (required.some((key) => !text(bank[key]))
      ? "Complete all bank details."
      : "")
  );
}
