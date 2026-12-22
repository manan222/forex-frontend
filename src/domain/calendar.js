const months = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

export const periodStatuses = ["Not Opened", "Open", "Closed"];

const pad = (n) => String(n).padStart(2, "0");

export function yearEnd(year) {
  return String(year).slice(-2);
}

export function monthEnd(year, month) {
  return new Date(year, month, 0).getDate();
}

export function periodKey(period, fiscalYear) {
  const name = String(period || "").toUpperCase();
  const match = name.match(/^([A-Z]{3})-(\d{2})$/);
  if (!match) return "";
  const month = months.indexOf(match[1]) + 1;
  if (!month) return "";
  const year = String(fiscalYear || "").slice(0, 4) || "20" + match[2];
  return year + "-" + pad(month);
}

export function buildPeriods(fiscalYear, startDate, endDate) {
  const year = Number(String(fiscalYear || "").slice(0, 4)) || new Date().getFullYear();
  const yy = yearEnd(year);
  const start = startDate || year + "-01-01";
  const end = endDate || year + "-12-31";
  const lines = months.map((month, i) => {
    const n = i + 1;
    const from = year + "-" + pad(n) + "-01";
    const to = year + "-" + pad(n) + "-" + pad(monthEnd(year, n));
    return {
      Period: month + "-" + yy,
      Status: "Not Opened",
      "Start date": from < start ? start : from,
      "End date": to > end ? end : to,
      Quarter: Math.ceil(n / 3),
      adjusting: false,
      key: year + "-" + pad(n),
    };
  });
  lines.push({
    Period: "ADJ-" + yy,
    Status: "Not Opened",
    "Start date": end,
    "End date": end,
    Quarter: 4,
    adjusting: true,
    key: "",
  });
  return lines;
}

export function newCalendarDraft(year = new Date().getFullYear()) {
  const fiscalYear = String(year);
  const startDate = fiscalYear + "-01-01";
  const endDate = fiscalYear + "-12-31";
  return {
    Code: "",
    Closed: false,
    FiscalYear: fiscalYear,
    Description: "FINANCIAL YEAR " + fiscalYear,
    StartDate: startDate,
    EndDate: endDate,
    "Operating unit": "Head office",
    lines: buildPeriods(fiscalYear, startDate, endDate),
  };
}

export function periodMap(calendars = []) {
  const map = {};
  for (const calendar of calendars) {
    for (const line of calendar.lines || []) {
      const key = line.key || periodKey(line.Period, calendar.FiscalYear);
      if (!key) continue;
      map[key] = calendar.Closed ? "Closed" : line.Status || "Not Opened";
    }
  }
  return map;
}
