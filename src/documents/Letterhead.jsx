import React from "react";
import { brand } from "./brand.js";
export function Logo() {
  return (
    <div className="logo">
      <img className="brand-full" src={brand.logo} alt={brand.name} />
      <img className="brand-icon" src={brand.icon} alt={brand.name} />
    </div>
  );
}
export function Letterhead({ label = "Demo workspace", printOnly = false }) {
  return (
    <div className={"letterhead" + (printOnly ? " print-only" : "")}>
      <img src={brand.logo} alt={brand.name} />
      <div>
        <b>{label}</b>
        <small>{brand.website}</small>
      </div>
    </div>
  );
}

export function DocumentTotals({ items }) {
  return (
    <div className="document-totals">
      {items.map(([label, value]) => (
        <div key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
