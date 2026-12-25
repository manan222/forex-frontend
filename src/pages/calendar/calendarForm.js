import { buildPeriods } from "../../commonFunctions/calendar.js";

// A new calendar has only a description. The rest is assigned on save.
export const newCalendar = () => ({ Description: "", lines: [] });

// A saved calendar always shows periods. Build them when the record has none.
export function initialCalendar(row) {
  if (row.lines?.length || !row.FiscalYear) return { lines: [], ...row };
  return {
    ...row,
    lines: buildPeriods(row.FiscalYear, row.StartDate, row.EndDate),
  };
}
