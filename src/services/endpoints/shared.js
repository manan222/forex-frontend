import { apiGet, unwrap } from "../api.js";
import { field } from "../mappers/shared.js";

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

// The id in the answer to a Create call, or 0 when it holds none. The new
// record can be wrapped: Transfers/Create answers { transfer, lines }, other
// routes { company }, { role } or { bank }. Without the id here the browser
// cannot tell its own copy from the saved one, and the listing shows both.
export function createdId(created) {
  if (typeof created === "number") return created || 0;
  const row =
    created?.data && !Array.isArray(created.data) ? created.data : created;
  const record =
    field(row, "company", "role", "bank", "transfer", "header") || row;
  return idKeys.map((key) => field(record, key)).find(Boolean) || 0;
}

const rowsIn = (value) =>
  Array.isArray(value)
    ? value
    : Array.isArray(value?.$values)
      ? value.$values
      : null;

export function listRows(payload) {
  const body = unwrap(payload);
  return (
    rowsIn(body) ||
    rowsIn(body?.data) ||
    rowsIn(body?.items) ||
    rowsIn(body?.result) ||
    rowsIn(body?.banks) ||
    rowsIn(body?.value) ||
    rowsIn(payload?.data) ||
    rowsIn(payload?.$values) ||
    []
  );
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
