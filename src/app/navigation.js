import { modules } from "../staticData/data.js";
import { VIEW } from "./views.js";
import { uiFormName } from "../services/mappers.js";

// Screen number for a role function, or -1 when this app has no such screen.
function functionIndex(row = {}) {
  for (const value of [row.functionName, row.Form, row.description]) {
    const index = modules.indexOf(uiFormName(value));
    if (index >= 0) return index;
  }
  return -1;
}

const viewable = (row) =>
  row.Status !== "Inactive" &&
  (row.Rights?.length ? row.Rights : ["View"]).includes("View") &&
  functionIndex(row) >= 0;

// Sidebar groups: one per active role, listing each screen the role can view.
export function roleMenus(user, data) {
  const groups = (user?.Roles || [])
    .map((role) =>
      typeof role === "string"
        ? { Role: role, Status: "Active", Functions: [] }
        : role,
    )
    .filter((role) => role.Status !== "Revoked")
    .map((role) => {
      // Server roles carry their functions; demo roles are looked up by name.
      const local = (data.Roles || []).find(
        (item) =>
          (role.roleId && item.id === role.roleId) || item.Name === role.Role,
      );
      const functions = role.Functions?.length
        ? role.Functions
        : local?.Forms || [];
      const seen = new Set();
      const items = [];
      for (const row of functions.filter(viewable)) {
        const index = functionIndex(row);
        if (seen.has(index)) continue;
        seen.add(index);
        items.push({
          index,
          label:
            row.prompt ||
            row.Prompt ||
            row.functionName ||
            row.Form ||
            row.description,
          module: modules[index],
        });
      }
      return { name: role.Role, items };
    })
    .filter((role) => role.items.length);
  return withReports(groups);
}

// Reports is listed once, just below Roles. The page itself still needs the Reports
// right. Without Roles in the menu, Reports stays where a role grants it.
function withReports(groups) {
  const isRoles = (item) => item.index === VIEW.roles;
  const isReports = (item) => item.index === VIEW.reports;
  const home = groups.find((group) => group.items.some(isRoles));
  if (!home) return groups;
  const module = modules[VIEW.reports];
  const reports = groups.flatMap((group) => group.items).find(isReports) || {
    index: VIEW.reports,
    label: module,
    module,
  };
  return groups
    .map((group) => {
      const items = group.items.filter((item) => !isReports(item));
      if (group === home)
        items.splice(items.findIndex(isRoles) + 1, 0, reports);
      return { ...group, items };
    })
    .filter((group) => group.items.length);
}
