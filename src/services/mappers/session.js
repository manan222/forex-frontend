import { modules } from "../../staticData/data.js";
import { uiFormName } from "./forms.js";
import { mapRoleFunction, mapRoleReport } from "./roles.js";
import { asDate, asList, field, firstList, isOff } from "./shared.js";
import { mapUser } from "./users.js";

export function usableFunctions(rows = []) {
  return (rows || []).filter((row) => {
    if (!row || row.Status === "Inactive") return false;
    if (row.Rights?.length && !row.Rights.includes("View")) return false;
    const form = uiFormName(row.Form || row.functionName || row.description);
    return modules.includes(form);
  });
}

function loginRoleHeader(line = {}) {
  const nested = field(line, "role");
  return nested && typeof nested === "object" ? nested : line;
}

function loginRoleFunctions(line = {}) {
  const header = loginRoleHeader(line);
  return firstList(
    field(line, "functions"),
    field(line, "roleFunctions"),
    field(line, "forms"),
    field(header, "functions"),
    field(header, "roleFunctions"),
    field(header, "forms"),
  );
}

function loginRoleReports(line = {}) {
  const header = loginRoleHeader(line);
  return firstList(field(line, "reports"), field(header, "reports"));
}

function loginFunctionRow(row) {
  if (typeof row === "string")
    return { functionName: row, vw: true, status: true };
  if (
    row &&
    typeof row === "object" &&
    field(row, "function") &&
    typeof field(row, "function") === "object"
  )
    return { ...field(row, "function"), ...row };
  return row || {};
}

function isLoginFunctionGrant(row) {
  if (!row || typeof row !== "object") return false;
  const roleName = field(row, "role", "roleName");
  const functionName = field(row, "functionName", "formName", "reportName");
  return (
    typeof roleName === "string" &&
    !!functionName &&
    !asList(field(row, "functions"))
  );
}

// A form granted without any right opens read-only.
const viewable = (row) =>
  row.Rights?.length ? row : { ...row, Rights: ["View"] };

export function mapLoginRoles(rows = []) {
  const list = asList(rows) || [];
  if (!list.some(isLoginFunctionGrant)) return list.map(mapLoginRole);
  const groups = [];
  const index = new Map();
  for (const row of list) {
    if (!isLoginFunctionGrant(row)) {
      const mapped = mapLoginRole(row);
      if (mapped.Role || mapped.roleId) groups.push(mapped);
      continue;
    }
    const name = String(field(row, "role", "roleName") || "").trim();
    if (!name) continue;
    let group = index.get(name.toLowerCase());
    if (!group) {
      group = {
        Role: name,
        Status: "Active",
        Assigned: asDate(field(row, "assigned", "creationDate")) || "",
        application: name,
        Functions: [],
        Reports: [],
      };
      index.set(name.toLowerCase(), group);
      groups.push(group);
    }
    const type = String(field(row, "roleType") || "F").toUpperCase();
    if (type === "R" || type === "REPORT") {
      const report = mapRoleReport({
        reportName: field(row, "functionName", "reportName"),
        displayName: field(row, "description", "displayName"),
        status: field(row, "status") === "Inactive" ? false : true,
      });
      if (
        report.Report &&
        !group.Reports.some((item) => item.Report === report.Report)
      )
        group.Reports.push(report);
      continue;
    }
    const mapped = viewable(mapRoleFunction(row));
    const existing = group.Functions.find(
      (item) =>
        item.Form === mapped.Form || item.functionName === mapped.functionName,
    );
    if (existing) {
      existing.Rights = [
        ...new Set([...(existing.Rights || []), ...(mapped.Rights || [])]),
      ];
      if (mapped.Status !== "Inactive") existing.Status = "Active";
    } else if (mapped.Form || mapped.functionName) {
      group.Functions.push(mapped);
    }
  }
  return groups;
}

export function mapLoginRole(line = {}) {
  if (typeof line === "string")
    return {
      Role: line,
      Status: "Active",
      Assigned: "",
      Functions: [],
      Reports: [],
    };
  const header = loginRoleHeader(line);
  const functions = loginRoleFunctions(line).map(loginFunctionRow);
  const reports = loginRoleReports(line);
  const status =
    field(line, "status", "Status") ?? field(header, "status", "Status");
  let mappedFunctions = functions
    .map((row) => {
      const mapped = viewable(
        row.Form && row.Rights ? row : mapRoleFunction(row),
      );
      return {
        ...mapped,
        prompt: mapped.prompt || field(row, "prompt", "Prompt") || "",
      };
    })
    .filter((row) => row.Form || row.functionName);
  if (
    mappedFunctions.length &&
    mappedFunctions.every((row) => row.Status === "Inactive")
  )
    mappedFunctions = mappedFunctions.map((row) => ({
      ...row,
      Status: "Active",
    }));
  return {
    Role:
      field(header, "roleName", "Role", "name") ||
      field(line, "roleName", "Role", "name") ||
      field(header, "application") ||
      field(line, "application") ||
      "",
    Status: isOff(status) ? "Revoked" : "Active",
    Assigned:
      asDate(field(line, "creationDate") || field(header, "creationDate")) ||
      "",
    roleId:
      field(header, "roleId") ||
      field(line, "roleId") ||
      field(header, "id") ||
      (field(line, "lineId") ? undefined : field(line, "id")),
    lineId: field(line, "lineId"),
    application:
      field(header, "application") || field(line, "application") || "",
    Functions: mappedFunctions,
    Reports: reports
      .map((row) => (row.Report ? row : mapRoleReport(row)))
      .filter((row) => row.Report),
  };
}

function catalogRole(data, role) {
  const roles = data.Roles || [];
  if (role.roleId) {
    const byId = roles.find((item) => item.id === role.roleId);
    if (byId) return byId;
  }
  return roles.find((item) => role.Role && item.Name === role.Role);
}

export function sessionUser(raw, data) {
  const user = mapUser(raw);
  const local = (data.Users || []).find(
    (row) =>
      row.Username?.toLowerCase() === user.Username.toLowerCase() ||
      (user.Email && row.Email?.toLowerCase() === user.Email.toLowerCase()),
  );
  const mapped = (user.Roles || []).map((role) => {
    const match = catalogRole(data, role);
    if (!match) return role;
    return {
      ...role,
      Role: match.Name || role.Role,
      application: role.application || match.Application,
      Functions: usableFunctions(role.Functions).length
        ? role.Functions
        : match.Forms || [],
      Reports: role.Reports?.length ? role.Reports : match.Reports || [],
    };
  });
  const Roles = mapped.some((role) => role.Role && role.Status !== "Revoked")
    ? mapped
    : local?.Roles?.length
      ? local.Roles
      : (data.Roles || [])
          .filter((role) => role.locked)
          .map((role) => ({
            Role: role.Name,
            Status: "Active",
            Assigned: user.From || "",
            application: role.Application,
            Functions: role.Forms || [],
            Reports: role.Reports || [],
          }));
  return {
    ...local,
    ...user,
    Username: user.Username || local?.Username,
    Status: "Active",
    Dashboard: user.Dashboard !== false,
    Roles,
  };
}
