import { dateKey, rights } from "../../staticData/data.js";
import { available } from "../../commonFunctions/access.js";
import { isActive, newRow } from "../../components/editableRows.js";

export const initialRole = (row) =>
  row.Name
    ? structuredClone({
        ...row,
        Forms: row.Forms || [],
        Reports: row.Reports || [],
      })
    : {
        Name: "",
        Application: "",
        Description: "",
        From: dateKey(),
        Until: "",
        Forms: [],
        Reports: [],
      };

export const newForm = (Form = "") =>
  newRow({ Form, Rights: ["View"], Status: "Active" });
export const newReport = (Report = "") =>
  newRow({ Report, Display: "", Status: "Active" });

// Add the numbers of the listing to a role whose rows are known: a demo role,
// or one just saved. Listed server roles arrive with these numbers.
export const withTotals = (role, totalUsers) => ({
  ...role,
  totalForms: (role.Forms || []).filter(isActive).length,
  totalReports: (role.Reports || []).filter(isActive).length,
  totalUsers,
});

const plain = (name) =>
  String(name || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");

// Whether a row of the role holds this choice. The server can return the name of
// a saved row spelled differently, or its display name, so the id of the
// registered report counts first.
export function isChosen(choice, row, key) {
  if (choice.formId && choice.formId === row.formId) return true;
  const name = plain(row[key]);
  return !!name && [choice[key], choice.Display].map(plain).includes(name);
}

// A message when the role holds one report twice, or "". `listed` are the reports
// of the server. A saved row can only be switched off, so a role that already has
// a report twice is accepted once one of the two is inactive.
export function repeatedReport(rows, listed) {
  const choiceOf = (row) =>
    listed?.find((choice) => isChosen(choice, row, "Report"));
  const same = (a, b) =>
    (a.formId && a.formId === b.formId) ||
    plain(a.Report) === plain(b.Report) ||
    (!!choiceOf(a) && choiceOf(a) === choiceOf(b));
  const settled = (a, b) =>
    a.id && b.id && a.id !== b.id && !(isActive(a) && isActive(b));
  const repeated = rows.find((row, i) =>
    rows.slice(0, i).some((other) => same(other, row) && !settled(other, row)),
  );
  if (!repeated) return "";
  const name = choiceOf(repeated)?.Display || repeated.Report;
  return (
    'The report "' +
    name +
    '" is assigned to this role more than once. ' +
    (repeated.id
      ? "Clear the status of one of its rows."
      : "Remove one of its rows.")
  );
}

// Names that no row of the role uses yet. `key` is Form or Report. They are the
// `listed` rows of the server, for any application, or else the names
// registered under the application of the role.
export function unusedNames(data, role, key, listed) {
  const registered = role.Application
    ? available(data, key, role.Application)
    : [];
  const choices = listed || registered.map((name) => ({ [key]: name }));
  const free = choices.filter(
    (choice) => !role[key + "s"].some((row) => isChosen(choice, row, key)),
  );
  return [...new Set(free.map((choice) => choice[key]))];
}

// Any right implies View, and removing View removes every right.
export function toggleRight(given = [], right, on) {
  let next = given.filter((item) => item !== right);
  if (on) next = [...given, right, "View"];
  else if (right === "View") next = [];
  return rights.filter((item) => next.includes(item)); // Keep the fixed order.
}

// Move a role to another application and drop rows not registered under it. Reports
// listed by the server (`anyReport`) do not depend on the application.
export function changeApplication(data, role, Application, anyReport) {
  const keep = (key) => {
    const names = available(data, key, Application);
    return role[key + "s"].filter(
      (row) => !row[key] || names.includes(row[key]),
    );
  };
  const Forms = keep("Form"),
    Reports = anyReport ? role.Reports : keep("Report");
  const dropped =
    role.Forms.length + role.Reports.length - Forms.length - Reports.length;
  return { role: { ...role, Application, Forms, Reports }, dropped };
}

// The server keeps lines it is not told about. Send removed ones as inactive.
export function withRemoved(current = [], previous = [], key) {
  const removed = previous.filter(
    (row) =>
      row.id &&
      !current.some((item) => item.id === row.id || item[key] === row[key]),
  );
  return [
    ...current,
    ...removed.map((row) => ({ ...row, Status: "Inactive" })),
  ];
}
