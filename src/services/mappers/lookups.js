import { field } from "./shared.js";

const lookupName = (raw = {}) => raw.code || raw.Code || raw.List || "";

// Swagger does not describe GenericList, so likely other names are read too.
export function mapLookupLine(raw = {}, list = "", order = 1) {
  const Code = String(field(raw, "lineCode", "code", "value", "name") ?? "");
  return {
    List: list,
    Code,
    Value:
      field(raw, "codeDesc", "description", "text", "name", "value") || Code,
    Order: order,
    Status: "Active",
    lineId: raw.lineId || raw.id || 0,
  };
}

export function mapLookup(answer) {
  // GenericList can answer with the lines alone, also wrapped in `data`.
  const alone = [answer, answer?.data].find(Array.isArray);
  const raw = alone ? { lines: alone } : answer || {};
  const header =
    raw.header && typeof raw.header === "object" ? raw.header : raw;
  const list = lookupName(header);
  const lines =
    raw.lines ||
    raw.Lines ||
    header.lines ||
    header.Lines ||
    raw.lookupLine ||
    [];
  return {
    id: header.id || 0,
    code: list,
    application: header.application || "",
    userId: header.userId || 0,
    lines: lines.map((line, i) => mapLookupLine(line, list, i + 1)),
  };
}

export function lookupLinePayload(row) {
  return {
    lineId: row.lineId || 0,
    lineCode: row.Code,
    codeDesc: row.Value,
  };
}

export function lookupPayload(header, rows, userId) {
  return {
    id: header.id || 0,
    code: header.code || header.List,
    application: header.application || "Management",
    userId: userId || header.userId || 0,
    lines: (rows || []).map(lookupLinePayload),
  };
}

export function flattenLookups(headers = []) {
  return headers.flatMap((header) =>
    (header.lines || []).map((line, i) => ({
      ...line,
      List: header.code || line.List,
      Order: line.Order || i + 1,
      lookupId: header.id,
      application: header.application,
    })),
  );
}
