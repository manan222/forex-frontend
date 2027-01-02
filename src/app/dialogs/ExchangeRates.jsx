import React from "react";
import { useRates } from "../../components/useRates.js";
import { latestRates } from "../../services/exchangeRates.js";
import { codes, day, fmt } from "../../staticData/data.js";

export function ExchangeRates() {
  const { value, error, retry } = useRates("latest", latestRates);
  if (error)
    return (
      <div className="reference-rate" role="status">
        <span>Exchange rates could not be loaded.</span>
        <button className="link" onClick={retry}>
          Try again
        </button>
      </div>
    );
  if (!value) return <p role="status">Loading exchange rates…</p>;
  const rows = codes
    .filter((code) => code !== "USD")
    .map((code) => value.find((row) => row.quote === code))
    .filter(Boolean);
  return (
    <>
      <p>
        Units per USD. Published reference rates, not live market quotes.
        Source:{" "}
        <a href="https://frankfurter.dev" target="_blank" rel="noreferrer">
          Frankfurter
        </a>
      </p>
      {rows.map(({ quote, rate, date }) => (
        <div className="period" key={quote}>
          <span>
            {quote} per USD <small>{day(date)}</small>
          </span>
          <b>{fmt(rate, 4)}</b>
        </div>
      ))}
    </>
  );
}
