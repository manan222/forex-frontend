import { apiGetAll, getRecord, postRecord, putRecord } from "../api.js";
import {
  createFrontDeskPayload,
  mapFrontDesk,
  mergeFrontDesk,
  updateFrontDeskPayload,
} from "../mappers/frontDesks.js";
import { createdId } from "./shared.js";

// The `status` values of ForexDesk/GetAll, by the status the screens show.
const statusParams = {
  Draft: "draft",
  Posted: "posted",
  Cancelled: "cancelled",
};

// Tickets of one status, or of every status without one.
export async function listForexDesks(data, status) {
  const query = { status: statusParams[status] || "all" };
  return (await apiGetAll("ForexDesk/GetAll", undefined, query)).map((row) =>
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

// The ticket as the server stored it. It is already saved, so a failed read
// must not look like a failed save: keep the values that were sent.
async function readBack(sent, data) {
  if (!sent.apiId) return sent;
  try {
    return mergeFrontDesk(sent, await getFrontDesk(sent.apiId, data));
  } catch {
    return sent;
  }
}

// Create or update a ticket and return it with the number the server gave it.
export async function saveFrontDesk(record, data, userId) {
  if (record.apiId) {
    await updateFrontDesk(record, data, userId);
    return readBack(record, data);
  }
  const created = await createFrontDesk(record, data, userId);
  let apiId = 0;
  try {
    apiId = await resolveFrontDeskId(record, created, data);
  } catch {
    // Saved, but its id is unknown until the listing is loaded again.
  }
  return readBack({ ...record, apiId, createdBy: userId || 0 }, data);
}
