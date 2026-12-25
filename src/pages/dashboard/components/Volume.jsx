import React, { useMemo, useState } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { fmt } from "../../../staticData/data.js";
import { volumeSeries } from "../volume.js";
import { VolumeChart } from "./VolumeChart.jsx";

const periods = [
  [7, "7D"],
  [30, "1M"],
  [90, "3M"],
  [365, "1Y"],
];

export function Volume({ rows, data }) {
  const [period, setPeriod] = useState(30);
  const { total, prior, values, days, bucket } = useMemo(
    () => volumeSeries(rows, data, period),
    [rows, data, period],
  );
  return (
    <section className="volume">
      <header>
        <h2>Transaction volume</h2>
        <div className="seg">
          {periods.map(([length, label]) => (
            <button
              key={length}
              className={length === period ? "on" : ""}
              aria-pressed={length === period}
              onClick={() => setPeriod(length)}
            >
              {label}
            </button>
          ))}
        </div>
      </header>
      <div className="total">
        <small>USD</small> {fmt(total, 2)}
      </div>
      <div className="comparison">
        {prior ? (
          <>
            <b className={total >= prior ? "green" : "red"}>
              {total >= prior ? <TrendingUp /> : <TrendingDown />}
              {fmt(Math.abs(total / prior - 1) * 100, 1)}%
            </b>{" "}
            vs previous {period} days
          </>
        ) : (
          "Posted transactions · " + period + " days"
        )}
      </div>
      {/* A new key per period drops a hover position from the old scale. */}
      <VolumeChart key={period} values={values} days={days} bucket={bucket} />
    </section>
  );
}
