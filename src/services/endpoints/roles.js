import { sameText } from "../../commonFunctions/text.js";
import { apiGet, apiGetAll, getRecord, postRecord, putRecord } from "../api.js";
import {
  createRolePayload,
  mapRole,
  mapRoleFunction,
  mapRoleReport,
  roleFunctionsFrom,
  roleReportsFrom,
  updateRolePayload,
} from "../mappers/roles.js";
import { createdId, listRows } from "./shared.js";

export async function listRoles() {
  return (await apiGetAll("Roles/GetAll")).map((row) => mapRole(row));
}

export async function getRole(id) {
  const raw = await getRecord("Roles/GetById/" + id);
  const functions = roleFunctionsFrom(raw);
  const reports = roleReportsFrom(raw);
  if (functions && reports)
    return { ...mapRole(raw, functions, reports), detailed: true };
  const [nextFunctions, nextReports] = await Promise.all([
    functions ? Promise.resolve(functions) : listRoleFunctions(id),
    reports ? Promise.resolve(reports) : listRoleReports(id),
  ]);
  return {
    ...mapRole(raw, nextFunctions, nextReports),
    detailed: true,
  };
}

export async function listRoleFunctions(roleId) {
  return listRows(await apiGet("Roles/GetFunctions/" + roleId)).map(
    mapRoleFunction,
  );
}

export async function listRoleReports(roleId) {
  return listRows(await apiGet("Roles/GetReports/" + roleId)).map(
    mapRoleReport,
  );
}

export async function createRole(role, data, userId) {
  return postRecord("Roles/Create", createRolePayload(role, data, userId));
}

export async function updateRole(role, data, userId) {
  return putRecord(
    "Roles/UpdateById/" + role.id,
    updateRolePayload(role, data, userId),
  );
}

async function resolveRoleId(role, created) {
  const id = role.id || createdId(created) || created?.role?.roleId || 0;
  if (id) return id;
  const match = (await listRoles()).find((row) =>
    sameText(row.Name, role.Name),
  );
  return match?.id || 0;
}

export async function saveRole(role, data, userId) {
  const created = role.id
    ? await updateRole(role, data, userId)
    : await createRole(role, data, userId);
  const roleId = await resolveRoleId(role, created);
  if (!roleId) throw new Error("The role was saved without an id.");
  const remote = mapRole(typeof created === "object" && created ? created : {});
  return {
    ...role,
    id: roleId,
    Forms: remote.Forms.length ? remote.Forms : role.Forms,
    Reports: remote.Reports.length ? remote.Reports : role.Reports,
    detailed: true,
  };
}
