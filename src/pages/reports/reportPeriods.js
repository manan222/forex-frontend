import { dateKey } from "../../staticData/data.js";

// Quick choices for the From and To dates. `today` is "YYYY-MM-DD".
const ranges = {
  "All dates": (today) => ["", today],
  Today: (today) => [today, today],
  "This month": (today) => [today.slice(0, 8) + "01", today],
  "Last month": (today) => {
    const [year, month] = today.split("-").map(Number);
    // Day 0 is the last day of the month before.
    return [
      dateKey(new Date(year, month - 2, 1)),
      dateKey(new Date(year, month - 1, 0)),
    ];
  },
  "This year": (today) => [today.slice(0, 5) + "01-01", today],
};
export const CUSTOM = "Custom dates";
export const periods = [...Object.keys(ranges), CUSTOM];

export function periodDates(name, today = dateKey()) {
  const [from, to] = ranges[name](today);
  return { from, to };
}

// The choice that gives these dates, else CUSTOM.
export const periodOf = ({ from, to }, today = dateKey()) =>
  Object.keys(ranges).find((name) => {
    const dates = periodDates(name, today);
    return dates.from === from && dates.to === to;
  }) || CUSTOM;
