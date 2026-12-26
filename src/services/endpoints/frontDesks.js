import { apiGetAll, getRecord, postRecord, putRecord } from "../api.js";
import {
  createFrontDeskPayload,
  mapFrontDesk,
  updateFrontDeskPayload,
} from "../mappers/frontDesks.js";
import { createdId } from "./shared.js";

export async function listForexDesks(data) {
  return (await apiGetAll("ForexDesk/GetAll")).map((row) =>
    mapFrontDesk(row, data),
  );
}

export async function getFrontDesk(id, data) {
  return mapFrontDesk(await getRecord("ForexDesk/GetById/" + id), data);
}

export async function createFrontDesk(record, data, userId) {
  return postRecord(
    "ForexDesk/Create",
    createFrontDeskPayload(record, data, userId),
  );
}

export async function updateFrontDesk(record, data, userId) {
  return putRecord(
    "ForexDesk/UpdateById/" + record.apiId,
    updateFrontDeskPayload(record, data, userId),
  );
}

async function resolveFrontDeskId(record, created, data) {
  const id = createdId(created);
  if (id) return id;
  const match = (await listForexDesks(data)).find(
    (row) => row.id === record.id,
  );
  return match?.apiId || 0;
}

// Create or update a ticket. The answer may hold only an id or a message, so
// keep the values that were sent and take just the id from it.
export async function saveFrontDesk(record, data, userId) {
  if (record.apiId) {
    await updateFrontDesk(record, data, userId);
    return record;
  }
  const created = await createFrontDesk(record, data, userId);
  return {
    ...record,
    apiId: await resolveFrontDeskId(record, created, data),
    createdBy: userId || 0,
  };
}
