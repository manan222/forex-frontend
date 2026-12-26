import { ago } from "../../staticData/data.js";
import { journal } from "../../commonFunctions/ledger.js";

const add = (list) => list.reduce((a, b) => a + b, 0);

// USD volume for the last `period` days, from the debit side of the journal.
// Longer periods group several days into one chart point.
export function volumeSeries(rows, data, period) {
  const bucket = period === 365 ? 5 : period === 90 ? 3 : 1;
  const days = Array.from({ length: period }, (_, i) => ago(period - 1 - i));
  const visible = new Set(rows.map((row) => row.id));
  const totals = {};
  for (const line of journal(data)) {
    // Debits only, so both sides are not counted. A TT settles on a second
    // date; its client debit already counted the payment.
    if (!visible.has(line.id) || line.usd <= 0 || line.type === "TT settlement")
      continue;
    totals[line.date] = (totals[line.date] || 0) + line.usd / 100;
  }
  const daily = days.map((date) => totals[date] || 0);
  const values = [];
  for (let i = 0; i < daily.length; i += bucket)
    values.push(add(daily.slice(i, i + bucket)));
  return {
    bucket,
    days,
    values,
    total: add(daily),
    prior: add(days.map((_, i) => totals[ago(period + i)] || 0)),
  };
}

// A round step for the four gridlines, so the highest value fits under them.
function gridStep(highest) {
  const least = Math.max(highest, 100) / 4;
  const power = 10 ** Math.floor(Math.log10(least));
  return [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= least);
}
export const shortAmount = (value) =>
  value >= 1e6 ? value / 1e6 + "M" : value >= 1e3 ? value / 1e3 + "K" : value;

// Scale the values to the 600 × 160 plot and join them with a smooth line.
export function volumePath(values) {
  const unit = gridStep(Math.max(...values));
  const points = values.map((value, i) => [
    (i * 600) / (values.length - 1),
    160 - (40 * value) / unit,
  ]);
  const line = points.reduce((path, [x, y], i) => {
    if (!i) return "M0 " + y;
    const [px, py] = points[i - 1];
    const bend = (x - px) * 0.37;
    return `${path} C${px + bend} ${py} ${x - bend} ${y} ${x} ${y}`;
  }, "");
  return { unit, points, line };
}
