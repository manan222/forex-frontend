import { buildPeriods } from "../../commonFunctions/calendar.js";
import {
  apiGet,
  apiGetAll,
  getRecord,
  postRecord,
  putRecord,
  unwrap,
} from "../api.js";
import {
  calendarLinePayload,
  calendarPayload,
  mapCalendar,
  mapCalendarLine,
} from "../mappers/calendars.js";
import { listRows } from "./shared.js";

export async function listCalendarLines(headerId, calendar = {}) {
  return listRows(await apiGet("Calendar/GetLines/" + headerId)).map((row) =>
    mapCalendarLine(row, calendar.FiscalYear),
  );
}

function fillCalendarLines(calendar, lines) {
  const generated = buildPeriods(
    calendar.FiscalYear,
    calendar.StartDate,
    calendar.EndDate,
  );
  const source = lines.length ? lines : generated;
  return source.map((line) => {
    const match =
      generated.find((row) => row.Period === line.Period) ||
      generated.find(
        (row) =>
          row.Period.slice(0, 3) === String(line.Period || "").slice(0, 3),
      );
    return {
      ...match,
      ...line,
      "Start date": line["Start date"] || match?.["Start date"] || "",
      "End date": line["End date"] || match?.["End date"] || "",
      Quarter: line.Quarter || match?.Quarter || "",
      key: line.key || match?.key || "",
    };
  });
}

// Without its lines a calendar falls back to generated "Not Opened" periods,
// which block posting rather than allow it by mistake.
async function withCalendarLines(calendar, onError) {
  if (!calendar.id) return calendar;
  if ((calendar.lines || []).length)
    return { ...calendar, lines: fillCalendarLines(calendar, calendar.lines) };
  try {
    const lines = await listCalendarLines(calendar.id, calendar);
    return { ...calendar, lines: fillCalendarLines(calendar, lines) };
  } catch (err) {
    if (err.status !== 404) onError?.(err);
    return { ...calendar, lines: fillCalendarLines(calendar, []) };
  }
}

export async function listCalendars({ lines = false, onError } = {}) {
  const rows = (await apiGetAll("Calendar/GetAll")).map(mapCalendar);
  if (!lines) return rows;
  return Promise.all(rows.map((row) => withCalendarLines(row, onError)));
}

// The calendars with their periods, for the date check of a transaction form.
// GetCalendar/${headerId} can answer with the lines alone or with the calendar
// around them.
export async function listCalendarPeriods(onError) {
  const rows = (await apiGetAll("GenericList/GetCalendar")).map(mapCalendar);
  // Without an id its periods are unknown, and unknown periods count as open.
  if (rows.some((row) => !row.id && !row.lines.length))
    onError(
      Error(
        "The calendar list has no ids, so closed accounting periods could not be checked.",
      ),
    );
  return Promise.all(
    rows.map(async (row) => {
      if (!row.id || row.lines.length) return withCalendarLines(row);
      let lines = [];
      try {
        const answer = await apiGet("GenericList/GetCalendar/" + row.id);
        const found = listRows(answer);
        lines = found.length
          ? found.map((line) => mapCalendarLine(line, row.FiscalYear))
          : mapCalendar(unwrap(answer) || {}).lines;
      } catch (err) {
        if (err.status !== 404) onError(err);
      }
      return { ...row, lines: fillCalendarLines(row, lines) };
    }),
  );
}

export async function getCalendar(id) {
  const mapped = mapCalendar(await getRecord("Calendar/GetById/" + id));
  return withCalendarLines(mapped);
}

// Fiscal year, dates and operating unit the server assigns to the next calendar.
export async function getNextCalendar() {
  return mapCalendar(await getRecord("Calendar/getCalendar"));
}

export async function createCalendar(calendar, userId) {
  return postRecord("Calendar/Create", {
    ...calendarPayload(calendar, userId),
    calendarId: 0,
  });
}

export async function updateCalendar(calendar, userId) {
  const id = calendar.id || calendar.calendarId;
  return putRecord("Calendar/UpdateById/" + id, {
    ...calendarPayload(calendar, userId),
    calendarId: id,
  });
}

export async function updateCalendarLine(line, userId) {
  return putRecord(
    "Calendar/UpdateLineById/" + (line.lineId || line.id),
    calendarLinePayload(line),
    { userId },
  );
}

// Create a calendar and return it with the code, year, dates and periods from
// the answer. Values missing there are read with GetById.
async function addCalendar(calendar, userId) {
  const created = await createCalendar(calendar, userId);
  const answer = mapCalendar(
    created && typeof created === "object"
      ? created
      : { id: Number(created) || 0 },
  );
  const complete = answer.FiscalYear && answer.StartDate && answer.EndDate;
  try {
    if (answer.id && complete)
      return {
        ...(await withCalendarLines(answer)),
        Description: answer.Description || calendar.Description,
      };
    // An answer without an id: the newest calendar with this description.
    const id =
      answer.id ||
      Math.max(
        0,
        ...(await listCalendars())
          .filter((row) => row.Description === calendar.Description)
          .map((row) => row.id),
      );
    if (id) return await getCalendar(id);
  } catch (err) {
    if (err.status === 401) throw err;
  }
  // The calendar exists, so do not invite a second save.
  throw Error(
    "The calendar was saved, but its details could not be read. Close this form and reload the page.",
  );
}

export async function saveCalendar(calendar, userId) {
  if (!calendar.id) return addCalendar(calendar, userId);
  await updateCalendar(calendar, userId);
  const saved = await getCalendar(calendar.id);
  const wanted = calendar.lines || [];
  const nextLines = [];
  for (const line of saved.lines || []) {
    const match =
      wanted.find((row) => row.lineId && row.lineId === line.lineId) ||
      wanted.find((row) => row.Period === line.Period);
    const next = match ? { ...line, Status: match.Status } : line;
    if (next.lineId && match && match.Status !== line.Status)
      await updateCalendarLine(next, userId);
    nextLines.push(next);
  }
  return {
    ...saved,
    Description: calendar.Description,
    lines: nextLines.length ? nextLines : wanted,
  };
}
