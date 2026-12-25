import { apiGetAll, getRecord, postRecord, putRecord } from "../api.js";
import { unwrapKey } from "../mappers/shared.js";
import {
  createUserPayload,
  mapUser,
  updateUserPayload,
} from "../mappers/users.js";

export async function listUsers() {
  return (await apiGetAll("UsersController/GetAll"))
    .filter((row) => row && typeof row === "object")
    .map(mapUser);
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
