import { periodKey } from "../../commonFunctions/calendar.js";
import { asApiDateTime, asDate } from "./shared.js";

function calendarStatus(value) {
  const text = String(value || "").trim();
  if (/^open$/i.test(text)) return "Open";
  if (/^closed$/i.test(text)) return "Closed";
  if (/not\s*(open|started)|notopened/i.test(text)) return "Not Opened";
  return text || "Not Opened";
}

export function mapCalendarLine(raw = {}, fiscalYear = "") {
  const period = raw.periodName || raw.Period || raw.period || "";
  const start = asDate(
    raw.periodStartDate || raw.startDate || raw["Start date"],
  );
  const end = asDate(raw.periodEndDate || raw.endDate || raw["End date"]);
  const year =
    String(fiscalYear || raw.fiscalYear || "").slice(0, 4) ||
    (start ? start.slice(0, 4) : "");
  const adjusting = !!(raw.adjusting || /^ADJ-/i.test(period));
  const month = periodKey(period, year);
  return {
    id: raw.lineId || raw.id || 0,
    lineId: raw.lineId || raw.id || 0,
    headerId: raw.headerId || raw.calendarId || 0,
    Period: period,
    Status: calendarStatus(raw.status || raw.Status),
    "Start date": start,
    "End date": end,
    Quarter:
      raw.quarter ||
      raw.Quarter ||
      (month ? Math.ceil(+month.slice(5) / 3) : adjusting ? 4 : ""),
    adjusting,
    key: adjusting ? "" : month,
  };
}

export function mapCalendar(raw = {}) {
  const nested =
    raw.calendar && typeof raw.calendar === "object"
      ? raw.calendar
      : raw.header && typeof raw.header === "object"
        ? raw.header
        : null;
  if (nested) {
    raw = {
      ...nested,
      lines:
        raw.lines || raw.calendarLines || nested.lines || nested.calendarLines,
    };
  }
  const id = raw.calendarId || raw.id || 0;
  const fiscalYear = String(raw.fiscalYear || raw.FiscalYear || "");
  const start = asDate(raw.startDate || raw.StartDate);
  const end = asDate(raw.endDate || raw.EndDate);
  const lines = (raw.lines || raw.calendarLines || raw.Lines || []).map((row) =>
    mapCalendarLine(row, fiscalYear),
  );
  return {
    id,
    calendarId: id,
    Code:
      raw.calendarCode ||
      raw.code ||
      raw.Code ||
      (id ? "CC-C" + String(id).padStart(2, "0") : ""),
    Description: raw.description || raw.Description || "",
    FiscalYear: fiscalYear,
    StartDate: start,
    EndDate: end,
    "Operating unit":
      raw.operatingUnit || raw["Operating unit"] || "Head office",
    Closed: !!(raw.isClosed ?? raw.Closed),
    userId: raw.userId || 0,
    lines,
  };
}

export function calendarPayload(calendar, userId) {
  return {
    calendarId: calendar.id || calendar.calendarId || 0,
    description: calendar.Description,
    fiscalYear: String(calendar.FiscalYear || ""),
    startDate: asApiDateTime(calendar.StartDate),
    endDate: asApiDateTime(calendar.EndDate),
    operatingUnit: calendar["Operating unit"] || "Head office",
    isClosed: !!calendar.Closed,
    userId: userId || calendar.userId || 0,
  };
}

export function calendarLinePayload(line) {
  return {
    periodName: line.Period,
    status: line.Status,
    adjusting: !!line.adjusting,
  };
}
