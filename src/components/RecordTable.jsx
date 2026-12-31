import React, { Fragment, useState } from "react";
import { ChevronRight } from "lucide-react";
import { TableBusy } from "./Loaders.jsx";
import { Pager, usePages } from "./Pager.jsx";
import { EmptyRow } from "./Status.jsx";
import { useListed } from "./useListed.js";

// [name, rows] of each group, in the order the groups first appear.
function grouped(rows, groupBy) {
  const groups = new Map();
  for (const row of rows) {
    const name = groupBy(row);
    groups.set(name, [...(groups.get(name) || []), row]);
  }
  return [...groups];
}

// Searchable, paged table used by the setup pages.
// columns: [{ label, render(row) }]. action(row) fills the last cell, and
// `actionLabel` shows a title above it. With groupBy(row), which returns the name
// of a group, the rows fold under one heading per group and are not paged.
export function RecordTable({
  rows,
  columns,
  noun,
  action,
  actionLabel,
  busy,
  groupBy,
}) {
  const [query, setQuery] = useState(""),
    [folded, setFolded] = useState([]); // Names of the closed groups.
  const list = useListed(rows).filter((row) =>
    JSON.stringify(row).toLowerCase().includes(query.toLowerCase()),
  );
  const { rows: page, pager, reset } = usePages(list);
  const toggle = (name) =>
    setFolded((names) =>
      names.includes(name)
        ? names.filter((other) => other !== name)
        : [...names, name],
    );
  const recordRow = (row, i) => (
    <tr key={row.id || i}>
      {columns.map(({ label, render }) => (
        <td key={label}>{render(row)}</td>
      ))}
      <td>{action(row) || "—"}</td>
    </tr>
  );
  const groupRows = ([name, members]) => {
    // A search opens every group, so no match stays hidden.
    const open = !!query || !folded.includes(name);
    return (
      <Fragment key={name}>
        <tr className="group-row">
          <th colSpan={columns.length + 1}>
            <button
              type="button"
              aria-expanded={open}
              disabled={!!query}
              onClick={() => toggle(name)}
            >
              <ChevronRight />
              {name} <small>{members.length}</small>
            </button>
          </th>
        </tr>
        {open && members.map(recordRow)}
      </Fragment>
    );
  };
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
            ) : groupBy ? (
              grouped(list, groupBy).map(groupRows)
            ) : (
              page.map(recordRow)
            )}
            {!busy && !list.length && <EmptyRow columns={columns.length + 1} />}
          </tbody>
        </table>
      </div>
      {!groupBy && <Pager {...pager} label={noun} />}
    </section>
  );
}

// Column that shows one field of the record as it is.
export const column = (key, label = key) => ({
  label,
  render: (row) => row[key],
});
