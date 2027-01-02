import React from "react";
import { ArrowRight } from "lucide-react";
import { useRates } from "../../../components/useRates.js";
import { recentRates } from "../../../services/exchangeRates.js";
import { day, fmt } from "../../../staticData/data.js";
import { rateTrend } from "../rateTrend.js";
import { Flag } from "./Flag.jsx";

const shown = ["UGX", "EUR", "GBP", "AED"];

function RateRow({ code, days }) {
  const trend = days?.length ? rateTrend(days) : null;
  return (
    <div className="rate">
      <Flag code={code} />
      <b>
        {code} <small>per USD</small>
      </b>
      {trend && (
        <svg
          viewBox="0 0 80 28"
          className={"spark " + trend.tone}
          aria-hidden="true"
        >
          <polyline
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
            points={trend.points}
          />
        </svg>
      )}
      <div>
        <b>{trend ? fmt(trend.rate, 4) : "—"}</b>
        {trend && <small className={trend.tone}>{trend.change}</small>}
      </div>
    </div>
  );
}

// Published reference rates, with the change from the day before.
export function Rates({ open }) {
  const { value, error, retry } = useRates("recent", () => recentRates(shown));
  const date = value
    ?.map((row) => row.days.at(-1)?.date || "")
    .sort()
    .at(-1);
  return (
    <section className="rates">
      <header>
        <h2>
          Exchange rates{" "}
          <small>{date ? "as of " + day(date) : !error && "Loading…"}</small>
        </h2>
        <button className="link" onClick={open}>
          View all <ArrowRight />
        </button>
      </header>
      {error ? (
        <div className="reference-rate" role="status">
          <span>Exchange rates could not be loaded.</span>
          <button className="link" onClick={retry}>
            Try again
          </button>
        </div>
      ) : (
        shown.map((code) => (
          <RateRow
            key={code}
            code={code}
            days={value?.find((row) => row.code === code)?.days}
          />
        ))
      )}
    </section>
  );
}
