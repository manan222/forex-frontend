import { lookupRows, lookupSeeds } from "../../commonFunctions/lists.js";
import { sameText } from "../../commonFunctions/text.js";
import {
  apiGetAll,
  deleteRecord,
  getRecord,
  postRecord,
  putRecord,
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

let lookupSeedRun = null;

async function seedLookups(rows, userId) {
  let changed = false;
  for (const seed of lookupSeeds) {
    const match = rows.find((row) =>
      seed.aliases.some((alias) => sameText(alias, row.code)),
    );
    if (match) continue;
    try {
      await createLookup(
        { id: 0, code: seed.code, application: seed.application },
        lookupRows(seed.code, seed.values),
        userId,
      );
      changed = true;
    } catch {
      // Keep the lists already loaded if a seed write is refused.
    }
  }
  return changed ? listLookupHeaders() : rows;
}

// Create the starter lists the server does not have yet. Calls made at the same
// time share one run, so no list is created twice.
export async function ensureLookupSeeds(existing, userId) {
  if (lookupSeedRun) return lookupSeedRun;
  lookupSeedRun = seedLookups(existing || [], userId).finally(() => {
    lookupSeedRun = null;
  });
  return lookupSeedRun;
}

export async function getLookup(id) {
  return {
    ...mapLookup(await getRecord("Lookup/GetById/" + id)),
    detailed: true,
  };
}

export async function getLookupByCode(code) {
  return {
    ...mapLookup(
      await getRecord("Lookup/GetByCode/" + encodeURIComponent(code)),
    ),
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

// The server line of a value: matched by id, else by code.
const sameLine = (lines, row) =>
  lines.find((line) => line.lineId && line.lineId === row.lineId) ||
  lines.find((line) => sameText(line.Code, row.Code));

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
    for (const row of rows) {
      if (row.Status !== "Inactive") continue;
      const match = sameLine(lines, row);
      if (match?.lineId) {
        await deleteLookupLine(match.lineId);
        dirty = true;
      }
    }
    for (const row of active) {
      const match = sameLine(lines, row);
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
  const saved = rows.map((row, i) => {
    const line = row.Status === "Inactive" ? null : sameLine(lines, row);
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
