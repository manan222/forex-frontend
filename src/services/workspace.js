import { upgradeDemo, seed } from "../staticData/data.js";
import { journal, unvaluedOpenings } from "../commonFunctions/ledger.js";
import { upgradeAccess } from "../commonFunctions/access.js";
import { upgradeChart } from "../commonFunctions/chart.js";
import { upgradeLists } from "../commonFunctions/lists.js";
import { isApiSession } from "./auth.js";

function storedWorkspace() {
  try {
    return JSON.parse(localStorage.getItem("delta-v1"));
  } catch {
    return null; // Damaged storage: start from the demo data instead of failing.
  }
}
// The sample interbank transfers, also in workspaces saved with them. Transfers
// entered in the app, or samples edited there, have debit and credit lines.
const isSampleTransfer = (row) =>
  row.type === "Bank transfer" &&
  row.note === "Sample transaction" &&
  !row.debit &&
  !row.debits;

const isSample = (row) => !row.apiId && row.note === "Sample transaction";

export function loadWorkspace() {
  // Copy the seed: the upgrades below change the object they are given.
  const stored = storedWorkspace() || structuredClone(seed);
  stored.rows = stored.rows.filter((row) => !isSampleTransfer(row));
  if (!stored.ttSetup) {
    stored.Banks = [
      ...stored.Banks,
      ...seed.Banks.filter(
        (b) =>
          b.Use === "TT" &&
          !stored.Banks.some(
            (o) => o.Name === b.Name || o["Bank code"] === b["Bank code"],
          ),
      ),
    ];
    stored.ttSetup = true;
  }
  // Workspaces saved before sign-in existed: give seeded users their demo password.
  for (const user of stored.Users) {
    const demo = seed.Users.find((u) => u.Username === user.Username);
    if (!user.passwordHash && demo?.passwordHash)
      Object.assign(user, {
        passwordSalt: demo.passwordSalt,
        passwordHash: demo.passwordHash,
      });
  }
  for (const role of stored.Roles) {
    // Older role format: Sysadmin gained Reports before the access upgrade.
    if (role.Permissions && role.Permissions.Reports === undefined)
      role.Permissions.Reports =
        role.Name === "Sysadmin"
          ? ["Create", "Edit", "View", "Print", "Post"]
          : [];
  }
  if (isApiSession()) {
    // Sample expenses, receipts and transfers would count in real reports.
    stored.rows = stored.rows.filter((row) => !isSample(row));
    stored.Lookups = Array.isArray(stored.Lookups) ? stored.Lookups : [];
    stored["Lists of values"] = (stored["Lists of values"] || []).filter(
      (row) => row.lookupId,
    );
    // Only records read from the server, never the sample ones.
    stored["Opening balances"] = (stored["Opening balances"] || []).filter(
      (row) => row.apiId,
    );
    stored["Chart of accounts"] = (stored["Chart of accounts"] || []).filter(
      (row) => row.id,
    );
    stored.chartVersion = 2; // Server codes must not be renumbered.
  } else {
    upgradeLists(stored);
    // Demo dealer accounts saved before the field existed settle desk tickets.
    for (const bank of stored.Banks)
      if (bank.Use === "Desk") bank["Settlement account"] ??= "Yes";
  }
  return upgradeAccess(upgradeChart(upgradeDemo(stored)));
}
export function saveWorkspace(next) {
  journal(next); // Check both sides before persisting any workspace change.
  // The server may leave rates out. The demo workspace must have them all.
  const missing = isApiSession() ? [] : unvaluedOpenings(next);
  if (missing.length)
    throw Error("Enter a USD rate for the opening balance of " + missing[0]);
  localStorage.setItem("delta-v1", JSON.stringify(next));
}
