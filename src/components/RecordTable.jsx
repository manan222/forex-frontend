import React, { useState } from "react";
import { TableBusy } from "./Loaders.jsx";
import { Pager, usePages } from "./Pager.jsx";
import { EmptyRow } from "./Status.jsx";
import { useListed } from "./useListed.js";

// Searchable, paged table used by the setup pages.
// columns: [{ label, render(row) }]. action(row) fills the last cell, and
// `actionLabel` shows a title above it.
export function RecordTable({
  rows,
  columns,
  noun,
  action,
  actionLabel,
  busy,
}) {
  const [query, setQuery] = useState("");
  const list = useListed(rows).filter((row) =>
    JSON.stringify(row).toLowerCase().includes(query.toLowerCase()),
  );
  const { rows: page, pager, reset } = usePages(list);
  return (
    <section>
      <header>
        <input
          type="search"
          aria-label={"Search " + noun}
          placeholder={"Search " + noun + "…"}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            reset();
          }}
        />
        {busy
          ? "Loading…"
          : list.length + (list.length === 1 ? " record" : " records")}
      </header>
      <div className="scroll list-scroll">
        <table>
          <thead>
            <tr>
              {columns.map(({ label }) => (
                <th key={label}>{label}</th>
              ))}
              <th>
                {actionLabel || (
                  <span className="visually-hidden">Actions</span>
                )}
              </th>
            </tr>
          </thead>
          <tbody>
            {busy ? (
              <TableBusy columns={columns.length + 1} />
            ) : (
              page.map((row, i) => (
                <tr key={row.id || i}>
                  {columns.map(({ label, render }) => (
                    <td key={label}>{render(row)}</td>
                  ))}
                  <td>{action(row) || "—"}</td>
                </tr>
              ))
            )}
            {!busy && !list.length && <EmptyRow columns={columns.length + 1} />}
          </tbody>
        </table>
      </div>
      <Pager {...pager} label={noun} />
    </section>
  );
}

// Column that shows one field of the record as it is.
export const column = (key, label = key) => ({
  label,
  render: (row) => row[key],
});
