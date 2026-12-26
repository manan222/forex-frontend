import React from "react";
import { ArrowRight } from "lucide-react";
import { fmt, rates } from "../../../staticData/data.js";
import { Flag } from "./Flag.jsx";

// Sample movements and sparkline points. They are not live market data.
const samples = [
  {
    code: "UGX",
    change: "+0.42%",
    points:
      "0,22 7,16 13,19 21,10 26,12 31,9 38,18 43,16 51,19 59,9 65,12 73,4 80,6",
  },
  {
    code: "EUR",
    change: "−0.18%",
    points:
      "0,8 7,9 15,4 24,14 31,10 37,15 45,9 52,17 59,15 65,22 72,17 80,23",
  },
  {
    code: "GBP",
    change: "+0.65%",
    points:
      "0,21 7,12 14,18 20,15 26,23 32,19 39,11 45,14 53,7 59,13 68,5 74,10 80,3",
  },
  {
    code: "AED",
    change: "−0.09%",
    points:
      "0,5 8,11 14,6 21,8 28,16 35,10 41,14 49,10 55,20 61,15 68,21 74,18 80,23",
  },
];

function RateRow({ code, change, points }) {
  const tone = change.startsWith("+") ? "green" : "red";
  return (
    <div className="rate">
      <Flag code={code} />
      <b>
        {code} <small>per USD</small>
      </b>
      <svg viewBox="0 0 80 28" className={"spark " + tone}>
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
          points={points}
        />
      </svg>
      <div>
        <b>{fmt(rates.USD / rates[code], 4)}</b>
        <small className={tone}>{change}</small>
      </div>
    </div>
  );
}

export function Rates({ open }) {
  return (
    <section className="rates">
      <header>
        <h2>
          Exchange rates <small>Sample, not live</small>
        </h2>
        <button className="link" onClick={open}>
          View all <ArrowRight />
        </button>
      </header>
      {samples.map((sample) => (
        <RateRow key={sample.code} {...sample} />
      ))}
    </section>
  );
}
