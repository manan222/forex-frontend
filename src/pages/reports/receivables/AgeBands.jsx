import React from "react";
import { amount, bands } from "../../../commonFunctions/ageing.js";
import { ALL_BANDS, bandTotal, inBand, uniqueClients } from "./receivables.js";

// Outstanding debits per age band. Selecting a band shortlists its clients.
export function AgeBands({ rows, selected, onSelect }) {
  const all = bandTotal(rows, ALL_BANDS);
  const percent = (value) => (all ? (100 * value) / all : 0);
  return (
    <div className="age-bands">
      {["Total outstanding", ...bands].map((label, i) => {
        const band = i - 1; // The first card is ALL_BANDS.
        const value = bandTotal(rows, band);
        const clients = uniqueClients(inBand(rows, band)).length;
        return (
          <button
            key={label}
            aria-pressed={selected === band}
            onClick={() => onSelect(selected === band ? ALL_BANDS : band)}
          >
            <span>{label}</span>
            <strong>{amount(value)}</strong>
            <small>
              {clients} client{clients === 1 ? "" : "s"}
              {band === ALL_BANDS
                ? ""
                : " · " + Math.round(percent(value)) + "%"}
            </small>
            <i style={{ width: percent(value) + "%" }} />
          </button>
        );
      })}
    </div>
  );
}
