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

// Names that no row of the role uses yet. `key` is Form or Report. They are the
// `listed` rows of the server, which belong to no application, or else the names
// registered under the application of the role.
export function unusedNames(data, role, key, listed) {
  const registered = role.Application
    ? available(data, key, role.Application)
    : [];
  const names = listed ? listed.map((row) => row[key]) : registered;
  const used = role[key + "s"].map((row) => row[key]);
  return [...new Set(names)].filter((name) => !used.includes(name));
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
