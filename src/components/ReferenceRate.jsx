import React from "react";
import { day } from "../staticData/data.js";
import { canQuote, pairRate } from "../services/exchangeRates.js";
import { useRates } from "./useRates.js";

// A published rate beside a rate field. It is only entered when the user
// chooses it, so no posting takes a rate nobody has looked at.
export function ReferenceRate({ from, to, date, value, onUse }) {
  const key = canQuote(from, to, date) ? [from, to, date].join("|") : "";
  const {
    value: quote,
    error,
    retry,
  } = useRates(key, () => pairRate(from, to, date));
  if (!key) return null;
  return (
    <div className="reference-rate full" role="status">
      {quote ? (
        <>
          <span>
            Reference rate · 1 {from} = {quote.rate} {to} · {day(quote.date)} ·
            Frankfurter
          </span>
          {Number(value) !== quote.rate && (
            <button
              type="button"
              className="link"
              onClick={() => onUse(quote.rate)}
            >
              Use this rate
            </button>
          )}
        </>
      ) : error?.notCovered ? (
        <span>
          No reference rate is published for {from} to {to} on this date. Enter
          the rate yourself.
        </span>
      ) : error ? (
        <>
          <span>
            The reference rate could not be loaded. You can still enter the rate
            yourself.
          </span>
          <button type="button" className="link" onClick={retry}>
            Try again
          </button>
        </>
      ) : (
        <span>Loading reference rate…</span>
      )}
    </div>
  );
}
