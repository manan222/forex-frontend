import assert from "node:assert/strict";
import {
  apiFormName,
  bankPayload,
  formPayload,
  mapBank,
  mapForm,
  mapLoginRole,
  mapUser,
  mergeBanks,
  mergeForms,
  sessionUser,
  uiFormName,
  createUserPayload,
  updateUserPayload,
  userPayload,
} from "../../src/services/mappers.js";
import { pageOf } from "../../src/services/api.js";
import { seed } from "../../src/demo/data.js";

const usersPage = pageOf(
  {
    data: [{ id: 1 }, { id: 2 }],
    totalRecords: 6,
    pageNumber: 1,
    pageSize: 2,
    totalPages: 3,
  },
  1,
  2,
);
assert.equal(usersPage.rows.length, 2);
assert.equal(usersPage.totalRecords, 6);
assert.equal(usersPage.pageNumber, 1);
assert.equal(usersPage.pageSize, 2);
assert.equal(usersPage.totalPages, 3);

assert.equal(uiFormName("BankMaster"), "Banks");
assert.equal(uiFormName("ForexDesk"), "Forex desk");
assert.equal(apiFormName("Registered forms"), "RegisterForm");

const user = mapUser({
  id: 1,
  userName: "sysadmin",
  firstName: "Rashid",
  lastName: "Butt",
  email: "rashid@example.com",
  phoneNumber: "0700",
  dateFrom: "2026-01-01",
  dateTo: "2027-12-31",
  dashboard: true,
  loginTime: true,
  loginStartTime: "08:00:00",
  loginEndTime: "17:00:00",
  status: true,
});
assert.equal(user.Username, "sysadmin");
assert.equal(user.Mobile, "0700");
assert.equal(user.From, "2026-01-01");
assert.equal(user.StartTime, "08:00");
assert.equal(user.RestrictLogin, true);
assert.equal(user.Status, "Active");
assert.equal(mapUser({ status: false }).Status, "Inactive");
assert.equal(mapUser({ status: 1 }).Status, "Active");
assert.equal(mapUser({ status: 0 }).Status, "Inactive");
assert.equal(user.passwordHash, undefined);

const payload = userPayload(
  { ...user, Password: "Secret#1", Roles: [{ Role: "Management", Status: "Active" }] },
  seed,
);
assert.equal(payload.userName, "sysadmin");
assert.equal(payload.password, "Secret#1");
assert.equal(payload.status, true);
assert.equal(
  userPayload({ ...user, Status: "Inactive", Roles: [] }, seed).status,
  false,
);
assert.equal(payload.dateFrom, "2026-01-01");
assert.equal(payload.loginStartTime, "08:00:00");
assert.equal(payload.appUserLine[0].application, "Management");
assert.equal(payload.appUserLine[0].status, true);
assert.equal(
  userPayload(
    {
      ...user,
      Roles: [{ Role: "Management", Status: "Revoked" }],
    },
    seed,
  ).appUserLine[0].status,
  false,
);

const created = createUserPayload(
  {
    ...user,
    id: 9,
    Password: "Secret#1",
    RestrictLogin: true,
    Sunday: false,
    userId: 1,
    Roles: [{ Role: "Management", Status: "Active", Assigned: "2026-12-21" }],
  },
  seed,
);
assert.equal(created.id, 0);
assert.equal(created.userName, "sysadmin");
assert.equal(created.password, "Secret#1");
assert.equal(created.dateFrom, "2026-01-01");
assert.equal(created.dateTo, "2027-12-31");
assert.equal(created.loginStartTime, "08:00:00");
assert.equal(created.loginEndTime, "17:00:00");
assert.equal(created.dashboard, true);
assert.equal(created.sunday, false);
assert.equal(created.status, true);
assert.equal(created.userId, 1);
assert.equal(created.appUserLine[0].lineId, 0);
assert.equal(created.appUserLine[0].application, "Management");
assert.equal(created.appUserLine[0].status, true);
assert.equal(created.appUserLine[0].userId, 0);
assert.ok(!Number.isNaN(Date.parse(created.appUserLine[0].creationDate)));

assert.equal(
  updateUserPayload({ ...user, id: 1, Roles: [] }, seed).password,
  null,
);
assert.equal(
  updateUserPayload(
    { ...user, id: 1, Password: "Secret#1", Roles: [] },
    seed,
  ).password,
  "Secret#1",
);

const bank = mapBank({
  id: 4,
  bankName: "Stanbic USD",
  bankShortName: "Stanbic",
  currency: "USD",
  accountTitle: "Delta Forex",
  accountNumber: "1001",
  bankType: "Bank",
  bankUse: "TT",
  status: true,
  displayReport: "Yes",
  operatingUnit: "Kampala",
});
assert.equal(bank.Name, "Stanbic USD");
assert.equal(bank["Operating unit"], "Kampala");
assert.equal(bankPayload(bank, 1).bankName, "Stanbic USD");
assert.equal(bankPayload(bank, 1).userId, 1);

const form = mapForm({
  id: 9,
  name: "BankMaster",
  prompt: "Bank",
  formType: "Form",
  transType: "",
  application: "Management",
  rptLinkedFrm: false,
  status: true,
});
assert.equal(form.Name, "Banks");
assert.equal(form.Prompt, "Bank");
assert.equal(formPayload(form, 1).name, "BankMaster");

const banks = mergeBanks(seed.Banks, [bank]);
assert.ok(banks.some((row) => row.Name === "Stanbic"));
assert.ok(banks.some((row) => row["Account number"] === "1001"));

const forms = mergeForms(seed["Registered forms"], [form]);
assert.equal(forms.find((row) => row.Name === "Banks").id, 9);
assert.ok(forms.some((row) => row.Name === "Dashboard"));

const session = sessionUser(
  { userName: "sysadmin", firstName: "Rashid", lastName: "Butt", status: true },
  seed,
);
assert.equal(session.Status, "Active");
assert.ok(session.Roles.length > 0);

const synced = sessionUser(
  { userName: "sysadmin", firstName: "Rashid", lastName: "Butt", status: true },
  { ...seed, Users: [{ Username: "sysadmin", Roles: [] }] },
);
assert.ok(synced.Roles.length > 0);

const nestedLogin = sessionUser(
  {
    userName: "sysadmin",
    firstName: "Rashid",
    lastName: "Butt",
    roles: [
      {
        role: {
          roleId: 2,
          roleName: "Management Sysadmin",
          application: "Management",
        },
        functions: [
          {
            functionName: "BankMaster",
            description: "Bank",
            vw: true,
            cr: true,
            ed: true,
            status: true,
          },
          {
            functionName: "Companies",
            description: "Companies",
            vw: true,
            status: true,
          },
        ],
        reports: [],
      },
    ],
  },
  seed,
);
assert.equal(nestedLogin.Roles[0].Role, "Management Sysadmin");
assert.equal(nestedLogin.Roles[0].roleId, 2);
assert.equal(nestedLogin.Roles[0].Functions[0].Form, "Banks");
assert.ok(nestedLogin.Roles[0].Functions[0].Rights.includes("View"));
assert.equal(
  mapLoginRole({
    roleName: "Analyst",
    functions: {
      $values: [{ functionName: "Dashboard", vw: true, status: true }],
    },
  }).Functions[0].Form,
  "Dashboard",
);

console.log("API mapper checks passed");
