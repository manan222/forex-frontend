import { dateKey } from "../../staticData/data.js";
import { mapLoginRoles } from "./session.js";
import {
  active,
  asApiDate,
  asApiDateTime,
  asApiTime,
  asDate,
  asTime,
  field,
  firstList,
} from "./shared.js";

export function mapUser(raw = {}) {
  const start = asTime(raw.loginStartTime);
  const end = asTime(raw.loginEndTime);
  const roleRows = firstList(
    field(raw, "roles"),
    field(raw, "appUserLine"),
    field(raw, "userRoles"),
  );
  const roles = mapLoginRoles(roleRows);
  return {
    id: field(raw, "id"),
    Username: field(raw, "userName", "username", "Username") || "",
    "First name": field(raw, "firstName") || "",
    "Last name": field(raw, "lastName") || "",
    Email: field(raw, "email") || "",
    Mobile: field(raw, "mobile", "phoneNumber") || "",
    From: asDate(raw.dateFrom),
    Until: asDate(raw.dateTo),
    Status: active(field(raw, "status", "Status")),
    Dashboard: raw.dashboard !== false,
    RestrictLogin:
      raw.loginTime === true || raw.loginTime === "true" || raw.loginTime === 1
        ? !!(start && end && start !== end)
        : raw.loginTime === false ||
            raw.loginTime === "false" ||
            raw.loginTime === 0
          ? false
          : !!(start && end && start !== end),
    StartTime: start,
    EndTime: end,
    Sunday: !!raw.sunday,
    Roles: roles.filter((r) => r.Role || r.roleId),
    userId: raw.userId || raw.id,
    // Sign-in reportsCount. The sidebar shows Reports only when it is above 0.
    reportsCount:
      Number(
        field(raw, "reportsCount", "ReportsCount", "totalReportCount"),
      ) || 0,
  };
}

export function userPayload(user, data) {
  const roles = data?.Roles || [];
  return {
    id: user.id || 0,
    userName: user.Username,
    firstName: user["First name"],
    lastName: user["Last name"] || "",
    mobile: user.Mobile,
    email: user.Email,
    dateFrom: asApiDate(user.From),
    dateTo: asApiDate(user.Until),
    dashboard: user.Dashboard !== false,
    loginStartTime: user.RestrictLogin ? asApiTime(user.StartTime) : null,
    loginEndTime: user.RestrictLogin ? asApiTime(user.EndTime) : null,
    sunday: !!user.Sunday,
    status: user.Status !== "Inactive",
    userId: user.userId || user.id || 0,
    appUserLine: (user.Roles || [])
      .filter((r) => r.Role)
      .map((r) => {
        const role = roles.find((x) => x.Name === r.Role);
        return {
          lineId: r.lineId || 0,
          // Send the role's own id. The list position is only a fallback for
          // demo roles, which have none.
          roleId:
            r.roleId ||
            role?.id ||
            roles.findIndex((x) => x.Name === r.Role) + 1,
          application: r.application || role?.Application || "",
          // Local dates: in UTC the day would move back one on every save.
          creationDate: asApiDateTime(r.Assigned || dateKey()),
          status: r.Status !== "Revoked" && r.Status !== "Inactive",
          userId: user.id || 0,
        };
      }),
  };
}

// POST UsersController/Create body. New users always send id 0 and a password.
export function createUserPayload(user, data) {
  return {
    ...userPayload({ ...user, id: 0 }, data),
    password: user.Password || "",
  };
}

// PUT UsersController/UpdateById/${id} body. A null password keeps the old one.
export function updateUserPayload(user, data) {
  return { ...userPayload(user, data), password: user.Password || null };
}
