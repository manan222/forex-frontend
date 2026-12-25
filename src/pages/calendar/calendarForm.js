import { buildPeriods } from "../../commonFunctions/calendar.js";

// A new calendar: the user enters only the description. `assigned` holds the
// fiscal year, dates and operating unit.
export const newCalendar = (assigned) => ({
  ...assigned,
  Description: "",
  lines: [],
});

// A saved calendar always shows periods. Build them when the record has none.
export function initialCalendar(row) {
  if (row.lines?.length || !row.id) return { lines: [], ...row };
  return {
    ...row,
    lines: buildPeriods(row.FiscalYear, row.StartDate, row.EndDate),
  };
}
