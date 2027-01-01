import { sameText } from "../../commonFunctions/text.js";
import {
  apiGet,
  apiGetAll,
  deleteRecord,
  getRecord,
  postRecord,
  putRecord,
  unwrap,
} from "../api.js";
import {
  lookupLinePayload,
  lookupPayload,
  mapLookup,
} from "../mappers/lookups.js";
import { createdId } from "./shared.js";

export async function listLookupHeaders() {
  return (await apiGetAll("Lookup/GetAll")).map(mapLookup);
}

// The same headers for the Workspace forms, whose users may not open Lookup.
export async function listLookupChoices() {
  return (await apiGetAll("GenericList/GetLookup", 25)).map(mapLookup);
}

export async function getLookup(id) {
  return {
    ...mapLookup(await getRecord("Lookup/GetById/" + id)),
    detailed: true,
  };
}

const lookupTotal = (answer) =>
  Number(answer?.totalRecords || answer?.data?.totalRecords) || 0;

// GetByCode can answer with one page. Keep reading while the total is larger.
async function lookupByCodePages(code) {
  const path = "GenericList/GetByCode/" + encodeURIComponent(code);
  const first = await apiGet(path);
  const lookup = mapLookup(unwrap(first) || first);
  const total = lookupTotal(first);
  if (!total || total <= lookup.lines.length) return lookup;
  const pageSize = Math.max(lookup.lines.length, 1);
  const lines = [...lookup.lines];
  for (let pageNumber = 2; lines.length < total && pageNumber < 50; pageNumber++) {
    const next = mapLookup(
      unwrap(await apiGet(path, { pageNumber, pageSize })) || {},
    );
    if (!next.lines.length) break;
    lines.push(...next.lines);
  }
  return { ...lookup, lines };
}

export async function getLookupByCode(code) {
  const lookup = await lookupByCodePages(code);
  // GetByCode can return the lines without the list name. Keep the code asked for,
  // so the Currency dropdown can find its values.
  const list = lookup.code || code;
  return {
    ...lookup,
    code: list,
    lines: lookup.lines.map((line) => ({ ...line, List: list })),
    detailed: true,
  };
}

export async function createLookup(header, rows, userId) {
  return postRecord("Lookup/Create", {
    ...lookupPayload({ ...header, id: 0 }, rows, userId),
    id: 0,
  });
}

export async function updateLookup(header, rows, userId) {
  return putRecord(
    "Lookup/UpdateById/" + header.id,
    lookupPayload(header, rows, userId),
  );
}

export async function updateLookupLine(line, userId) {
  return putRecord(
    "Lookup/UpdateLineById/" + line.lineId,
    lookupLinePayload(line),
    { userId },
  );
}

export async function deleteLookupLine(lineId) {
  return deleteRecord("Lookup/DeleteLineById/" + lineId);
}

async function resolveLookupId(header, created) {
  const id = header.id || createdId(created) || created?.id || 0;
  if (id) return id;
  const match = (await listLookupHeaders()).find((row) =>
    sameText(row.code, header.code),
  );
  return match?.id || 0;
}

// The server line of a value: matched by id, else by code and description, else
// by code. Taken ids are skipped so CountryCurrency can keep two lines with the
// same code or the same description.
const sameLine = (lines, row, taken = new Set()) => {
  const free = (line) => line.lineId && !taken.has(line.lineId);
  const match =
    lines.find((line) => free(line) && line.lineId === row.lineId) ||
    lines.find(
      (line) =>
        free(line) &&
        sameText(line.Code, row.Code) &&
        sameText(line.Value, row.Value),
    ) ||
    lines.find((line) => free(line) && sameText(line.Code, row.Code));
  if (match?.lineId) taken.add(match.lineId);
  return match;
};

// `usedBy` is the page a new list belongs to. Existing lists keep theirs.
export async function saveLookupList(list, rows, data, userId, usedBy) {
  const existing =
    (data.Lookups || []).find((row) => sameText(row.code, list)) ||
    (rows.find((row) => row.lookupId)
      ? { id: rows.find((row) => row.lookupId).lookupId, code: list }
      : null);
  const header = {
    id: existing?.id || 0,
    code: list,
    application: existing?.application || usedBy || "Management",
  };
  // A form can read a list without its id. Creating it again would copy it.
  if (existing && !header.id) header.id = await resolveLookupId(header);
  const active = rows.filter((row) => row.Status !== "Inactive");
  const created = header.id
    ? await updateLookup(header, active, userId)
    : await createLookup(header, active, userId);
  const id = await resolveLookupId(header, created);
  const remote = mapLookup(
    typeof created === "object" && created
      ? { ...created, id, code: created.code || list, lines: created.lines }
      : { id, code: list, lines: active },
  );
  let lines = remote.lines.length ? remote.lines : [];
  if (id && !lines.length) lines = (await getLookup(id)).lines;
  if (id) {
    let dirty = false;
    const taken = new Set();
    for (const row of rows) {
      if (row.Status !== "Inactive") continue;
      const match = sameLine(lines, row, taken);
      if (match?.lineId) {
        await deleteLookupLine(match.lineId);
        dirty = true;
      }
    }
    for (const row of active) {
      const match = sameLine(lines, row, taken);
      if (
        match?.lineId &&
        (match.Code !== row.Code || match.Value !== row.Value)
      ) {
        await updateLookupLine({ ...row, lineId: match.lineId }, userId);
        dirty = true;
      }
    }
    if (dirty) lines = (await getLookup(id)).lines;
  }
  const taken = new Set();
  const saved = rows.map((row, i) => {
    const line =
      row.Status === "Inactive" ? null : sameLine(lines, row, taken);
    return {
      ...row,
      ...(line || {}),
      List: list,
      Code: row.Code,
      Value: row.Value,
      Status: row.Status || "Active",
      Order: row.Order || i + 1,
      lookupId: id,
      lineId: row.Status === "Inactive" ? 0 : line?.lineId || row.lineId || 0,
    };
  });
  return {
    header: {
      id,
      code: list,
      application: header.application,
      lines: saved,
      detailed: true,
    },
    rows: saved,
  };
}
