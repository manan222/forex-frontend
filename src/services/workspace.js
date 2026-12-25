import { upgradeDemo, seed } from "../staticData/data.js";
import { journal } from "../commonFunctions/ledger.js";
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
export function loadWorkspace() {
  // Copy the seed: the upgrades below change the object they are given.
  const stored = storedWorkspace() || structuredClone(seed);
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
    stored.Lookups = Array.isArray(stored.Lookups) ? stored.Lookups : [];
    stored["Lists of values"] = (stored["Lists of values"] || []).filter(
      (row) => row.lookupId,
    );
  } else upgradeLists(stored);
  return upgradeAccess(upgradeChart(upgradeDemo(stored)));
}
export function saveWorkspace(next) {
  journal(next); // Check both sides before persisting any workspace change.
  localStorage.setItem("delta-v1", JSON.stringify(next));
}
