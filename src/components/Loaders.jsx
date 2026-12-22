import React from "react";

export function Spinner({ label = "Loading" }) {
  return (
    <span className="spinner" role="status" aria-label={label}>
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function TableBusy({ columns = 6, label = "Loading records" }) {
  return (
    <tr className="table-busy">
      <td colSpan={columns}>
        <Spinner label={label} />
      </td>
    </tr>
  );
}

export function PageSkeleton({ label = "Loading workspace" }) {
  return (
    <div className="boot" role="status" aria-label={label}>
      <div className="boot-nav">
        <span className="skeleton wide" />
        <span className="skeleton" />
        <span className="skeleton" />
        <span className="skeleton short" />
        <span className="skeleton" />
        <span className="skeleton short" />
      </div>
      <div className="boot-main">
        <span className="skeleton title" />
        <div className="boot-cards">
          <span className="skeleton card" />
          <span className="skeleton card" />
          <span className="skeleton card" />
        </div>
        <span className="skeleton table" />
      </div>
    </div>
  );
}

export function CardSkeleton({ count = 3 }) {
  return (
    <div className="boot-cards" role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <span className="skeleton card" key={i} />
      ))}
    </div>
  );
}
