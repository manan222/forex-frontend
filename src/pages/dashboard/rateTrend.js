// The latest rate, its change from the day before and the sparkline points in
// an 80 by 28 box. `days` is oldest first.
export function rateTrend(days) {
  const values = days.map((row) => row.rate);
  const last = values.at(-1);
  const before = values.at(-2) ?? last;
  const change = +((last / before - 1) * 100).toFixed(2);
  const low = Math.min(...values);
  const range = Math.max(...values) - low;
  const step = 80 / Math.max(values.length - 1, 1);
  return {
    rate: last,
    change:
      (change > 0 ? "+" : change < 0 ? "−" : "") +
      Math.abs(change).toFixed(2) +
      "%",
    tone: change > 0 ? "green" : change < 0 ? "red" : "",
    // A pegged currency does not move: draw it through the middle.
    points: values
      .map((value, i) => {
        const y = range ? 24 - ((value - low) / range) * 20 : 14;
        return (i * step).toFixed(1) + "," + y.toFixed(1);
      })
      .join(" "),
  };
}
