import React, { useState } from "react";
import { day, fmt } from "../../../staticData/data.js";
import { shortAmount, volumePath } from "../volume.js";

export function VolumeChart({ values, days, bucket }) {
  const [hover, setHover] = useState(null);
  const { unit, points, line } = volumePath(values);
  const last = values.length - 1;
  // Find the chart point nearest to the pointer.
  function track(e) {
    const box = e.currentTarget.getBoundingClientRect();
    const index = Math.round(((e.clientX - box.left) / box.width) * last);
    setHover(Math.max(0, Math.min(last, index)));
  }
  return (
    <div
      className="plot"
      onPointerLeave={() => setHover(null)}
      onPointerMove={track}
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <div className="gridline" key={i} style={{ bottom: i * 25 + "%" }}>
          <span>{shortAmount(i * unit)}</span>
        </div>
      ))}
      <svg viewBox="0 0 600 160" preserveAspectRatio="none">
        <defs>
          <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#dceb27" stopOpacity=".65" />
            <stop offset="1" stopColor="#e4f222" stopOpacity=".025" />
          </linearGradient>
        </defs>
        <path fill="url(#fill)" d={line + " L600 160H0Z"} />
        <path
          d={line}
          fill="none"
          stroke="#28300d"
          strokeWidth="2.3"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {hover !== null && (
        <aside style={{ left: (100 * hover) / last + "%" }}>
          <i style={{ top: points[hover][1] / 1.6 + "%" }} />
          <b style={{ right: hover > values.length / 2 ? 5 : "auto" }}>
            {day(days[hover * bucket])}
            {bucket > 1 ? " · " + bucket + "d" : ""}
            <br />
            USD {fmt(values[hover], 2)}
          </b>
        </aside>
      )}
      <footer>
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i}>
            {day(days[Math.round(((days.length - 1) * i) / 5)]).slice(0, -5)}
          </span>
        ))}
      </footer>
    </div>
  );
}
