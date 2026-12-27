import { apiGet, unwrap } from "../api.js";

// Every name the API uses for an id, in the order they are tried.
const idKeys = [
  "id",
  "bankId",
  "companyId",
  "currencyId",
  "beneficiaryId",
  "fileId",
  "roleId",
  "userId",
  "calendarId",
  "accountId",
  "lineId",
];

// The id in the answer to a Create call, or 0 when it holds none.
export function createdId(created) {
  if (typeof created === "number") return created || 0;
  const row =
    created?.data && !Array.isArray(created.data) ? created.data : created;
  const record = row?.company || row?.role || row?.bank || row;
  return idKeys.map((key) => record?.[key]).find(Boolean) || 0;
}

export function listRows(payload) {
  const body = unwrap(payload);
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.items)) return body.items;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

// Read a child list such as a company's currencies. A 404 means it has none.
// Other failures go to `onError` so one bad record cannot empty a listing;
// without `onError` they are thrown.
export async function readList(path, onError) {
  try {
    return listRows(await apiGet(path));
  } catch (err) {
    if (err.status === 404) return [];
    if (!onError || err.status === 401) throw err;
    onError(err);
    return [];
  }
}

// The `status` value of a GetAll request, by the status the screens show.
const statusParams = {
  Draft: "draft",
  Posted: "posted",
  Cancelled: "cancelled",
};
export const statusParam = (status) => statusParams[status] || "all";
