import { apiGetAll, getRecord, postRecord, putRecord } from "../api.js";
import { listRoles } from "./roles.js";
import { unwrapKey } from "../mappers/shared.js";
import {
  createUserPayload,
  mapUser,
  updateUserPayload,
} from "../mappers/users.js";

// The listing can name a role by its id alone. mapLoginRole then shows the
// application, so the name is read from the roles.
const unnamed = (role) => role.roleId && role.Role === role.application;

export async function listUsers() {
  const users = (await apiGetAll("UsersController/GetAll"))
    .filter((row) => row && typeof row === "object")
    .map(mapUser);
  if (!users.some((user) => user.Roles.some(unnamed))) return users;
  let roles = [];
  try {
    roles = await listRoles();
  } catch (err) {
    // The users are still worth showing without the names of their roles.
    if (err.status === 401) throw err;
  }
  const nameOf = (role) =>
    (unnamed(role) && roles.find(({ id }) => id === role.roleId)?.Name) ||
    role.Role;
  return users.map((user) => ({
    ...user,
    Roles: user.Roles.map((role) => ({ ...role, Role: nameOf(role) })),
  }));
}

export async function getUser(id) {
  const raw = await getRecord("UsersController/GetById/" + id);
  const header = unwrapKey(raw, "user") || {};
  return mapUser({
    ...header,
    appUserLine:
      raw?.appUserLine ||
      header.appUserLine ||
      raw?.roles ||
      header.roles ||
      raw?.userRoles ||
      header.userRoles,
    roles: raw?.roles || header.roles,
  });
}

export async function createUser(user, data) {
  return postRecord("UsersController/Create", createUserPayload(user, data));
}

// Edit user: PUT UsersController/UpdateById/${id}
export async function updateUser(user, data) {
  return putRecord(
    "UsersController/UpdateById/" + user.id,
    updateUserPayload(user, data),
  );
}
