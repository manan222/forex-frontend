import { dateKey } from "../../staticData/data.js";
import { withoutMarks } from "../../components/editableRows.js";

export const noRoleMessage = "Assign at least one active role.";
export const isRevoked = (row) => row.Status === "Revoked";
export const activeRoles = (user) =>
  user.Roles.filter((row) => !isRevoked(row) && row.Role).length;

export const initialUser = (row) =>
  row.Username
    ? {
        Dashboard: true,
        ...row,
        // Older records list role names only.
        Roles: (row.Roles || []).map((role) =>
          typeof role === "string"
            ? { Role: role, Status: "Active" }
            : { ...role },
        ),
      }
    : {
        Status: "Active",
        From: dateKey(),
        Until: "",
        Dashboard: true,
        RestrictLogin: false,
        Roles: [],
      };

const lower = (text) => String(text || "").trim().toLowerCase();

// Returns a message, or "" when the user can be saved. `row` is the user being
// edited, which must not clash with itself.
export function userProblem(user, row, users) {
  const taken = users.some(
    (other) =>
      other !== row &&
      !(row.id && other.id === row.id) &&
      !(row.Username && lower(other.Username) === lower(row.Username)) &&
      lower(other.Username) === lower(user.Username),
  );
  if (taken) return "Username must be unique.";
  if (user.Until && user.From > user.Until)
    return "Date to must be on or after date from.";
  return activeRoles(user) ? "" : noRoleMessage;
}

// The record to save, without the form's own fields.
export function userRecord({ Confirm, StartTime, EndTime, ...user }) {
  return {
    ...user,
    Username: user.Username.trim(),
    Roles: withoutMarks(user.Roles),
    ...(user.RestrictLogin ? { StartTime, EndTime } : {}),
  };
}

// Link each role of a server user to the listed role, by id or by name.
export function linkRoles(rows, roles) {
  return rows.map((row) => {
    const match = roles.find(
      (role) =>
        (row.roleId && role.id === row.roleId) ||
        (row.Role && role.Name === row.Role),
    );
    return {
      ...row,
      Role: match?.Name || row.Role,
      application: row.application || match?.Application || "",
      roleId: row.roleId || match?.id,
    };
  });
}
