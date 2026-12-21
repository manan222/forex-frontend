import React, { useState } from "react";
import { ArrowRight, TrendingUp, TrendingDown } from "lucide-react";
import { rates, ago, fmt, day } from "../demo/data.js";
import { journal } from "../domain/ledger.js";

function Flag({ code }) {
  return (
    <svg className="flag" viewBox="0 0 30 30" aria-hidden="true">
      {code === "UGX" ? (
        <>
          {[
            "#161616",
            "#ffd526",
            "#db2626",
            "#161616",
            "#ffd526",
            "#db2626",
          ].map((color, i) => (
            <rect key={i} y={i * 5} height="5" width="30" fill={color} />
          ))}
          <circle cx="15" cy="15" r="5" fill="white" />
          <path d="M15 18v-5l-2-1 4 1-1 3-3-1" stroke="#262626" />
        </>
      ) : code === "USD" ? (
        <>
          <rect width="30" height="30" fill="white" />
          {Array.from({ length: 7 }, (_, i) => (
            <rect key={i} width="30" height="2.35" y={i * 4.6} fill="#d7444a" />
          ))}
          <rect width="15" height="16" fill="#284980" />
          {Array.from({ length: 20 }, (_, i) => (
            <circle
              key={i}
              cx={2 + (i % 4) * 3.5}
              cy={2 + Math.floor(i / 4) * 3}
              r=".7"
              fill="white"
            />
          ))}
        </>
      ) : code === "EUR" ? (
        <>
          <rect width="30" height="30" fill="#1944a4" />
          {Array.from({ length: 12 }, (_, i) => (
            <circle
              key={i}
              cx="15"
              cy="6"
              r="1.1"
              transform={"rotate(" + i * 30 + " 15 15)"}
              fill="gold"
            />
          ))}
        </>
      ) : code === "GBP" ? (
        <>
          <rect width="30" height="30" fill="#183575" />
          {["white", "#d32b42"].map((c, i) => (
            <g key={c} stroke={c}>
              <path d="M0 4L30 26M0 26L30 4" strokeWidth={i ? 2 : 5} />
              <path d="M15 0V30M0 15H30" strokeWidth={i ? 5 : 9} />
            </g>
          ))}
        </>
      ) : (
        <>
          <rect width="30" height="10" fill="#13864b" />
          <rect y="10" width="30" height="10" fill="white" />
          <rect y="20" width="30" height="10" />
          <rect width="10" height="30" fill="#dc283b" />
        </>
      )}
    </svg>
  );
}
export function Rates({ open }) {
  return (
    <section className="rates">
      <header>
        <h2>Exchange rates</h2>
        <button className="link" onClick={open}>
          View all <ArrowRight />
        </button>
      </header>
      {["UGX", "EUR", "GBP", "AED"].map((c, i) => (
        <div className="rate" key={c}>
          <Flag code={c} />
          <b>
            {c} <small>per USD</small>
          </b>
          <svg
            viewBox="0 0 80 28"
            className={"spark " + (i % 2 ? "red" : "green")}
          >
            <polyline
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
              points={
                [
                  "0,22 7,16 13,19 21,10 26,12 31,9 38,18 43,16 51,19 59,9 65,12 73,4 80,6",
                  "0,8 7,9 15,4 24,14 31,10 37,15 45,9 52,17 59,15 65,22 72,17 80,23",
                  "0,21 7,12 14,18 20,15 26,23 32,19 39,11 45,14 53,7 59,13 68,5 74,10 80,3",
                  "0,5 8,11 14,6 21,8 28,16 35,10 41,14 49,10 55,20 61,15 68,21 74,18 80,23",
                ][i]
              }
            />
          </svg>
          <div>
            <b>{fmt(rates.USD / rates[c], 4)}</b>
            <small className={i % 2 ? "red" : "green"}>
              {["+0.42%", "−0.18%", "+0.65%", "−0.09%"][i]}
            </small>
          </div>
        </div>
      ))}
    </section>
  );
}
export function Volume({ rows, data }) {
  let [n, set] = useState(30),
    [hover, point] = useState(null);
  const bucket = n === 365 ? 5 : n === 90 ? 3 : 1;
  const days = Array.from({ length: n }, (_, i) => ago(n - 1 - i));
  const totals = {};
  const visible = new Set(rows.map((r) => r.id));
  for (const l of journal(data)) {
    if (!visible.has(l.id) || l.usd <= 0 || l.type === "TT settlement")
      continue;
    totals[l.date] = (totals[l.date] || 0) + l.usd / 100;
  }
  let values = days.map((d) => totals[d] || 0),
    sum = (a) => a.reduce((x, y) => x + y, 0),
    total = sum(values),
    prior = sum(days.map((_, i) => totals[ago(n + i)] || 0));
  values = values
    .filter((_, i) => i % bucket === 0)
    .map((_, i) => sum(values.slice(i * bucket, (i + 1) * bucket)));
  let unit = Math.max(1, Math.ceil(Math.max(...values) / 4e7)) * 1e7;
  let path = values.map((v, i) => [
    (i * 600) / (values.length - 1),
    160 - (40 * v) / unit,
  ]);
  let line = path.reduce((p, [x, y], i) => {
    if (!i) return "M0 " + y;
    let [a, b] = path[i - 1],
      m = (x - a) * 0.37;
    return (
      p + " C" + (a + m) + " " + b + " " + (x - m) + " " + y + " " + x + " " + y
    );
  }, "");
  return (
    <section className="volume">
      <header>
        <h2>Transaction volume</h2>
        <div className="seg">
          {[7, 30, 90, 365].map((v, i) => (
            <button
              className={v === n ? "on" : ""}
              key={v}
              onClick={() => {
                set(v);
                point(null);
              }}
            >
              {["7D", "1M", "3M", "1Y"][i]}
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
            vs previous {n} days
          </>
        ) : (
          "Posted transactions · " + n + " days"
        )}
      </div>
      <div
        className="plot"
        onPointerLeave={() => point(null)}
        onPointerMove={(e) => {
          let b = e.currentTarget.getBoundingClientRect();
          point(
            Math.max(
              0,
              Math.min(
                values.length - 1,
                Math.round(
                  ((e.clientX - b.left) / b.width) * (values.length - 1),
                ),
              ),
            ),
          );
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div className="gridline" key={i} style={{ bottom: i * 25 + "%" }}>
            <span>{i ? (i * unit) / 1e6 + "M" : "0"}</span>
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
          <aside style={{ left: (100 * hover) / (values.length - 1) + "%" }}>
            <i style={{ top: path[hover][1] / 1.6 + "%" }} />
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
              {day(days[Math.round(((n - 1) * i) / 5)]).slice(0, -5)}
            </span>
          ))}
        </footer>
      </div>
    </section>
  );
}
