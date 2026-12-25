import React from "react";
import { codes, fmt, rates } from "../../staticData/data.js";

export function SampleRates() {
  return (
    <>
      <p>Sample rates · Units per USD</p>
      {codes.map((code) => (
        <div className="period" key={code}>
          {code} per USD<b>{fmt(rates.USD / rates[code], 4)}</b>
        </div>
      ))}
    </>
  );
}
