import React from "react";

export function LevelFilters({ name, status, onName, onStatus }) {
  return (
    <>
      <input
        type="search"
        aria-label="Filter level 5 by name"
        placeholder="Filter by name…"
        value={name}
        onChange={(e) => onName(e.target.value)}
      />
      <div className="seg" role="group" aria-label="Status filter">
        {["All", "Active", "Inactive"].map((option) => (
          <button
            type="button"
            key={option}
            aria-pressed={status === option}
            className={status === option ? "on" : ""}
            onClick={() => onStatus(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </>
  );
}
