import {
  apiGet,
  apiGetAll,
  getRecord,
  postRecord,
  putRecord,
  unwrap,
} from "../api.js";
import {
  mapTransfer,
  mapTransGlCode,
  transferPayload,
  transferRef,
  withTransferLineIds,
} from "../mappers/transfers.js";
import { voucherLines } from "../../commonFunctions/transfer.js";
import { field } from "../mappers/shared.js";
import { createdId, listRows, readList, statusParam } from "./shared.js";

const transferStatuses = ["Posted", "Draft", "Cancelled"];

const rowsOf = (payload) => {
  const rows = listRows(payload);
  if (rows.length) return rows;
  const body = unwrap(payload) || payload || {};
  return listRows(
    body.glCodes || body.accounts || body.codes || body.glCode || body.list,
  );
};

// Accounts the transfer form can debit or credit. `search` matches a name or code.
export async function listTransGlCodes(search = "") {
  return rowsOf(await apiGet("Transfers/GetTransGlCodes", { search }))
    .map(mapTransGlCode)
    .filter((account) => account.name && account.Status !== "Inactive");
}

async function transfersOf(status) {
  return apiGetAll("Transfers/GetAll", undefined, { status });
}

// `status=all` can answer with posted transfers only. Read each status and keep
// the first copy of a transfer.
async function transfersFor(status) {
  if (status)
    return [{ status, rows: await transfersOf(statusParam(status)) }];
  return Promise.all(
    transferStatuses.map(async (name) => ({
      status: name,
      rows: await transfersOf(statusParam(name)),
    })),
  );
}

async function namedData(data) {
  if (data.TransGlCodes?.length) return data;
  try {
    return { ...data, TransGlCodes: await listTransGlCodes() };
  } catch {
    return data;
  }
}

async function withDetails(rows, data) {
  return Promise.all(
    rows.map(async ({ queried, ...row }) => {
      let next = row;
      if (row.apiId && (row.amount == null || row.amount === "" || !row.status)) {
        try {
          next = { ...row, ...(await getTransfer(row, data)) };
        } catch {
          next = row;
        }
      }
      return next.status ? next : { ...next, status: queried || "Posted" };
    }),
  );
}

// Transfers of one status, or of every status without one.
export async function listTransfers(data, status) {
  const named = await namedData(data);
  const groups = await transfersFor(status);
  const seen = new Set();
  const listed = [];
  for (const group of groups) {
    for (const raw of group.rows) {
      const id = field(raw, "id");
      if (id != null && seen.has(id)) continue;
      if (id != null) seen.add(id);
      listed.push({
        ...mapTransfer(raw, named),
        status: mapTransfer(raw, named).status,
        queried: group.status,
      });
    }
  }
  return withDetails(listed, named);
}

// One transfer with its lines. GetById is read first, then GetLines when needed.
export async function getTransfer(row, data) {
  const named = await namedData(data);
  const raw = await getRecord("Transfers/GetById/" + row.apiId);
  const listed = Array.isArray(raw?.lines)
    ? raw.lines
    : Array.isArray(raw?.lines?.$values)
      ? raw.lines.$values
      : [];
  const lines = listed.length
    ? listed
    : await readList("Transfers/GetLines/" + row.apiId);
  if (!lines.length)
    throw Error("The server returned this transfer without its lines.");
  return mapTransfer({ ...raw, id: row.apiId, lines }, named);
}

async function updateTransferLine(line, userId) {
  return putRecord("Transfers/UpdateLineById/" + line.lineId, line, { userId });
}

async function resolveTransferId(record, created) {
  const id = record.apiId || createdId(created);
  if (id) return id;
  const match = (await apiGetAll("Transfers/GetAll")).find(
    (row) =>
      String(field(row, "narration") || "") === String(record.note || "") &&
      String(field(row, "transDate") || "").slice(0, 10) === record.date,
  );
  return Number(field(match || {}, "id")) || 0;
}

// Save with its status: Draft, Posted or Cancelled.
export async function saveTransfer(record, data, userId) {
  const savedLines = record.transferLines || [];
  if (record.status === "Cancelled") {
    if (record.apiId)
      await putRecord(
        "Transfers/UpdateById/" + record.apiId,
        transferPayload({ ...record, apiId: record.apiId }, userId),
      );
    return { ...record, id: record.id || transferRef(record.apiId) };
  }
  const { debits, credits } = voucherLines(record);
  const numbered = withTransferLineIds(
    [
      ...debits.map((line) => ({ ...line, side: "debit" })),
      ...credits.map((line) => ({ ...line, side: "credit" })),
    ],
    savedLines,
  );
  const unknown = numbered.find((line) => Number(line.amount) && !line.accountId);
  if (unknown)
    throw Error(
      (unknown.account || "A line") +
        " has no ledger account, so this cannot be saved.",
    );
  const payload = transferPayload(
    {
      ...record,
      debits: numbered.filter((line) => line.side === "debit"),
      credits: numbered.filter((line) => line.side === "credit"),
    },
    userId,
  );
  if (record.apiId)
    for (const line of payload.lines)
      if (line.lineId) await updateTransferLine(line, userId);
  const created = record.apiId
    ? await putRecord("Transfers/UpdateById/" + record.apiId, payload)
    : await postRecord("Transfers/Create", { ...payload, id: 0 });
  let apiId = 0;
  try {
    apiId = await resolveTransferId(record, created);
  } catch (err) {
    if (err.status === 401) throw err;
  }
  let remote = mapTransfer(
    typeof created === "object" && created
      ? { ...created, id: apiId || created.id, lines: created.lines || payload.lines }
      : { id: apiId, lines: payload.lines },
    data,
  );
  if (apiId && !remote.debits?.length) {
    try {
      remote = await getTransfer({ apiId }, data);
    } catch {
      remote = { ...remote, apiId };
    }
  }
  return {
    ...record,
    ...remote,
    id: remote.id || record.id || transferRef(apiId),
    apiId: apiId || remote.apiId,
    actor: record.actor,
    status: record.status,
  };
}
