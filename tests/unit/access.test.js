import assert from "node:assert/strict";
import { seed, CASH_ACCOUNT } from "../../src/demo/data.js";
import {
  permits,
  reportLabel,
  roleProblem,
  roleNames,
  upgradeAccess,
} from "../../src/domain/access.js";
import {
  nextCode,
  postingAccounts,
  upgradeChart,
  childrenOf,
} from "../../src/domain/chart.js";
import { canSignIn, withinHours } from "../../src/services/auth.js";
import { journal } from "../../src/domain/ledger.js";

const copy = () => structuredClone(seed);
const admin = seed.Users[0];

// Seeded sysadmin roles reach every application's screens.
for (const form of [
  "Payments",
  "Chart of accounts",
  "Roles",
  "Registered forms",
])
  assert.ok(permits(seed, admin, form, "Edit"), form);
assert.equal(reportLabel(seed, admin, "Trial balance"), "Trial balance");

// A role grants only its own rows, rights and reports.
{
  const data = copy();
  const user = {
    Username: "u",
    Roles: [{ Role: "Management", Status: "Active" }],
  };
  assert.ok(permits(data, user, "Banks"));
  assert.ok(!permits(data, user, "Banks", "Edit"));
  assert.ok(!permits(data, user, "Payments"));
  data.Roles.find((r) => r.Name === "Management").Reports[1].Display =
    "TB summary";
  assert.equal(reportLabel(data, user, "Trial balance"), "TB summary");
  // Revoked roles, inactive rows and unregistered forms grant nothing.
  user.Roles[0].Status = "Revoked";
  assert.ok(!permits(data, user, "Banks"));
  user.Roles[0].Status = "Active";
  data.Roles.find((r) => r.Name === "Management").Forms[0].Status = "Inactive";
  assert.ok(!permits(data, user, "Banks"));
  data["Registered forms"].find((x) => x.Name === "Companies").Status =
    "Inactive";
  assert.ok(!permits(data, user, "Companies"));
  // Expired role dates.
  data.Roles.find((r) => r.Name === "Management").Until = "2000-01-01";
  assert.ok(!permits(data, user, "Beneficiaries"));
  // Hidden dashboard.
  assert.ok(!permits(seed, { ...admin, Dashboard: false }, "Dashboard"));
}

// Role validation.
{
  const base = {
    Name: "Clerk",
    Application: "Workspace",
    Forms: [{ Form: "Payments", Rights: ["View"], Status: "Active" }],
    Reports: [],
  };
  assert.equal(roleProblem(base, seed), "");
  assert.match(roleProblem({ ...base, Name: "management" }, seed), /unique/);
  assert.match(
    roleProblem(
      { ...base, Forms: [{ Form: "Banks", Rights: ["View"] }] },
      seed,
    ),
    /not registered under Workspace/,
  );
  assert.match(
    roleProblem(
      {
        ...base,
        Application: "Management",
        Forms: [{ Form: "Banks", Rights: ["View"] }],
        Reports: [{ Report: "Journal", Status: "Active" }],
      },
      seed,
    ),
    /Reports form/,
  );
  assert.match(roleProblem({ ...base, Forms: [] }, seed), /at least one/);
}

// Older workspaces: roles split by application and users keep access.
{
  const old = copy();
  delete old.accessVersion;
  delete old["Registered forms"];
  old.Roles = [
    {
      Name: "Sysadmin",
      Permissions: {
        Payments: ["View", "Print"],
        Banks: ["View"],
        Users: ["View"],
      },
    },
    { Name: "Desk", Permissions: { "Forex desk": ["View", "Create"] } },
  ];
  old.Users = [{ ...admin, Roles: ["Sysadmin", "Desk"] }];
  upgradeAccess(old);
  assert.deepEqual(
    old.Roles.map((r) => r.Name),
    [
      "Workspace Sysadmin",
      "Management Sysadmin",
      "Administration Sysadmin",
      "Desk",
    ],
  );
  assert.deepEqual(
    roleNames(old.Users[0]),
    old.Roles.map((r) => r.Name),
  );
  assert.ok(permits(old, old.Users[0], "Payments", "Export"));
  assert.ok(permits(old, old.Users[0], "Forex desk", "Create"));
  assert.ok(old.Roles[0].locked);
}

// Account codes.
{
  const assets = seed["Chart of accounts"].find((a) => a.Code === "3");
  assert.equal(nextCode(seed, assets), "3-20");
  const cash = seed["Chart of accounts"].find((a) => a.Code === "3-10-01-01");
  assert.equal(nextCode(seed, cash), "3-10-01-01-0002");
  assert.equal(
    nextCode(
      seed,
      seed["Chart of accounts"].find((a) => a.Code === CASH_ACCOUNT),
    ),
    null,
  );
  assert.ok(postingAccounts(seed).every((a) => a.Level === 5));
  assert.equal(
    childrenOf(seed, "Root")
      .map((a) => a.Name)
      .join(),
    "Equity,Liabilities,Assets,Revenue,Expenses",
  );
}

// Older 1 / 11 / 111 codes move to the new format with their postings.
{
  const old = copy();
  delete old.chartVersion;
  old["Chart of accounts"] = [
    "Assets",
    "Liabilities",
    "Equity",
    "Income",
    "Expenses",
  ].flatMap((Nature, i) =>
    [Nature, "General", "Operations", "Local", Nature + " account"].map(
      (Name, j) => ({
        Nature,
        Name,
        Code: String(i + 1) + "1".repeat(j),
        Parent: j ? String(i + 1) + "1".repeat(j - 1) : "Root",
        Level: j + 1,
      }),
    ),
  );
  old["Opening balances"][0].Account = "11111";
  old.rows = [
    {
      ...seed.rows.find((r) => r.type === "Expense" && r.status === "Posted"),
      id: "DF-1",
      account: "51111 · Expenses account",
    },
  ];
  upgradeChart(old);
  assert.equal(old["Opening balances"][0].Account, "3-10-01-01-0001");
  assert.equal(old.rows[0].account, "5-10-01-01-0001 · Expenses account");
  assert.equal(
    old["Chart of accounts"].find((a) => a.Name === "Equity account").Code,
    "1-10-01-01-0001",
  );
  journal(old); // Still balances after the move.
}

// Login timing.
const timed = {
  ...admin,
  RestrictLogin: true,
  StartTime: "08:00",
  EndTime: "18:00",
};
assert.ok(withinHours(timed, "09:30"));
assert.ok(!withinHours(timed, "19:00"));
assert.ok(
  withinHours({ ...timed, StartTime: "22:00", EndTime: "06:00" }, "23:15"),
);
assert.ok(!canSignIn(timed, undefined, "07:59"));
assert.ok(canSignIn(admin));
assert.ok(
  !canSignIn({
    ...admin,
    Roles: [{ Role: "Workspace Sysadmin", Status: "Revoked" }],
  }),
);

console.log("Roles, users, chart codes, migrations and login timing passed.");

// Amount mask: grouping while typing, plain values for posting.
{
  const { groupDigits, plainAmount } =
    await import("../../src/components/amount.js");
  assert.equal(groupDigits("1000000.12"), "1,000,000.12");
  assert.equal(groupDigits("1000.0"), "1,000.0");
  assert.equal(groupDigits("100"), "100");
  assert.equal(plainAmount("1,000,000.129"), "1000000.12");
  assert.equal(plainAmount("00012a.5.6"), "12.56");
  assert.equal(plainAmount("1,250.75", 0), "1250");
  assert.equal(plainAmount("-5"), "5");
}

// Version 2 roles lose the placeholder Accounting, Restrict and Hold rights.
{
  const v2 = copy();
  v2.accessVersion = 2;
  v2.Roles[0].Forms[0].Rights = ["View", "Accounting", "Hold", "Restrict"];
  upgradeAccess(v2);
  assert.deepEqual(v2.Roles[0].Forms[0].Rights, ["View"]);
  assert.equal(v2.accessVersion, 6);
  // Version 6: roles with Expenses keep the same rights on Loan receipts.
  const pr = v2.Roles.find((r) => r.Name === "Payment & Receipt");
  pr.Forms = pr.Forms.filter((f) => f.Form !== "Loan receipts");
  v2["Registered forms"] = v2["Registered forms"].filter(
    (x) => x.Name !== "Loan receipts",
  );
  v2.accessVersion = 5;
  upgradeAccess(v2);
  const user = {
    Username: "u",
    Roles: [{ Role: "Payment & Receipt", Status: "Active" }],
  };
  assert.ok(permits(v2, user, "Loan receipts", "Post"));
  assert.equal(
    v2["Registered forms"].find((x) => x.Name === "Loan receipts")[
      "Trans type"
    ],
    "Loan receipt",
  );
  // Version 5 fills Prompt, Trans type and Linked on the register.
  const pay = v2["Registered forms"].find((x) => x.Name === "Payments");
  assert.equal(pay.Prompt, "Payments");
  assert.equal(pay["Trans type"], "TT payment");
  assert.equal(pay.Linked, "No");
  // Version 4 registers Lists of values for the Management admins.
  assert.ok(permits(v2, admin, "Lists of values", "Edit"));
}

// Lists of values feed dropdowns; system values are protected.
{
  const { lov, valueProblem, valuesOf } =
    await import("../../src/domain/lists.js");
  const data = copy();
  assert.deepEqual(lov(data, "Payment mode"), ["Cash", "Cheque", "Credit"]);
  data["Lists of values"].push({
    List: "Payment mode",
    Value: "Mobile money",
    Order: 4,
    Status: "Active",
  });
  assert.ok(lov(data, "Payment mode").includes("Mobile money"));
  const mobile = valuesOf(data, "Payment mode").at(-1);
  mobile.Status = "Inactive";
  assert.ok(!lov(data, "Payment mode").includes("Mobile money"));
  // A record that already uses it still shows it.
  assert.ok(lov(data, "Payment mode", "Mobile money").includes("Mobile money"));
  const cash = valuesOf(data, "Payment mode")[0];
  assert.match(
    valueProblem(data, "Payment mode", { Code: "CHK", Value: "cheque" }),
    /already/,
  );
  assert.match(
    valueProblem(data, "Payment mode", { ...cash, Status: "Inactive" }, cash),
    /cannot be switched off/,
  );
  assert.match(
    valueProblem(data, "Payment mode", { ...cash, Value: "Notes" }, cash),
    /cannot be renamed/,
  );
}

// Prompts label menu items; starter lists arrive in saved workspaces.
{
  const { prompt } = await import("../../src/domain/access.js");
  const { upgradeLists, lov } = await import("../../src/domain/lists.js");
  const data = copy();
  data["Registered forms"].find((x) => x.Name === "Banks").Prompt =
    "Bank accounts";
  assert.equal(prompt(data, "Banks"), "Bank accounts");
  assert.equal(prompt(data, "Payments"), "Payments");
  const old = copy();
  old["Lists of values"] = [
    {
      List: "Payment mode",
      Value: "Cash",
      Order: 1,
      Status: "Active",
      system: true,
    },
    { List: "City", Value: "Mbarara", Order: 1, Status: "Active" },
  ];
  upgradeLists(old);
  assert.deepEqual(lov(old, "Status"), ["Active", "Inactive"]);
  assert.equal(lov(old, "Country").length, 9);
  // A list the user already edited keeps only their values.
  assert.deepEqual(lov(old, "City"), ["Mbarara"]);
}

// Codes: seeded, suggested for older values, unique within a list.
{
  const { valueProblem, suggestCode, upgradeLists, valuesOf } =
    await import("../../src/domain/lists.js");
  const data = copy();
  assert.deepEqual(
    valuesOf(data, "Country")
      .slice(0, 3)
      .map((x) => x.Code),
    ["UG", "PK", "GB"],
  );
  assert.deepEqual(
    valuesOf(data, "City").map((x) => x.Code),
    ["KLA", "LHE", "ISB", "KHI"],
  );
  assert.match(
    valueProblem(data, "Country", { Code: "ug", Value: "Uganda East" }),
    /Code UG is already used/,
  );
  assert.match(
    valueProblem(data, "Country", { Code: "", Value: "Ghana" }),
    /Enter a code/,
  );
  assert.match(
    valueProblem(data, "Country", { Code: "G H", Value: "Ghana" }),
    /letters, numbers/,
  );
  assert.equal(
    valueProblem(data, "Country", { Code: "GH", Value: "Ghana" }),
    "",
  );
  assert.equal(suggestCode(data, "Country", "Ugandan Shilling"), "UGAN");
  // Values saved before codes existed get one on load.
  const old = copy();
  old["Lists of values"] = [
    { List: "City", Value: "Mbarara", Order: 1, Status: "Active" },
    { List: "City", Value: "Mbale", Order: 2, Status: "Active" },
  ];
  upgradeLists(old);
  assert.deepEqual(
    valuesOf(old, "City").map((x) => x.Code),
    ["MBAR", "MBAL"],
  );
}
