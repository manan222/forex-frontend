import React, { useState } from "react";
import { Download, Pencil } from "lucide-react";
import { csv } from "../../../documents/csv.js";
import { TableBusy } from "../../../components/Loaders.jsx";
import { Pager, usePages } from "../../../components/Pager.jsx";
import { SortButton } from "../../../components/SortButton.jsx";
import { EmptyRow, status } from "../../../components/Status.jsx";
import { useListed } from "../../../components/useListed.js";
import { fieldsFor, promptOf, registerRows } from "../registerFilters.js";
import { RegisterFilters } from "./RegisterFilters.jsx";

function exportRegister(type, columns, rows) {
  csv(type + "-register", [
    columns.map(([, label]) => label),
    ...rows.map((row) =>
      columns.map(([key]) =>
        key === "Linked" ? row.Linked || "No" : row[key] || "",
      ),
    ),
  ]);
}

function cellOf(row, key) {
  if (key === "Prompt") return promptOf(row);
  if (key === "Linked") return row.Linked || "No";
  if (key === "Status")
    return status(row.Status === "Inactive" ? "Inactive" : "Active");
  return row[key] || "—";
}

function RegisterRow({ row, columns, onEdit }) {
  const inactive = row.Status === "Inactive";
  return (
    <tr className={inactive ? "off" : ""}>
      <td className="act">
        {onEdit && (
          <button
            type="button"
            className="icon-button"
            aria-label={"Edit " + promptOf(row)}
            onClick={() => onEdit(row)}
          >
            <Pencil />
          </button>
        )}
      </td>
      {columns.map(([key]) => (
        <td key={key}>{cellOf(row, key)}</td>
      ))}
    </tr>
  );
}

// Register of the forms or of the reports, by `type`. Every column has a filter, as
// on the legacy screen.
export function RegisterTable({
  type,
  list: all,
  data,
  exportable,
  busy,
  onEdit,
}) {
  const columns = fieldsFor(type);
  const noun = type.toLowerCase() + "s";
  const [filters, setFilters] = useState({}),
    [descending, setDescending] = useState(false);
  const list = useListed(all);
  const rows = registerRows(list, filters, descending);
  const { rows: page, pager, reset } = usePages(rows);
  const filtering = Object.values(filters).some(Boolean);
  function filter(next) {
    setFilters(next);
    reset();
  }
  return (
    <section className="register">
      <header>
        <small>
          {busy ? "Loading…" : rows.length + " of " + list.length + " " + noun}
        </small>
        <div className="flex">
          {filtering && (
            <button type="button" onClick={() => filter({})}>
              Clear filters
            </button>
          )}
          {exportable && (
            <button
              className="outline"
              onClick={() => exportRegister(type, columns, rows)}
            >
              <Download />
              Export CSV
            </button>
          )}
        </div>
      </header>
      <div className="scroll list-scroll">
        <table className="grid register-grid">
          <thead>
            <tr>
              <th className="act">Action</th>
              {columns.map(([key, label]) => (
                <th key={key}>
                  {key === "Prompt" ? (
                    <SortButton
                      label={label}
                      descending={descending}
                      onChange={setDescending}
                    />
                  ) : (
                    label
                  )}
                </th>
              ))}
            </tr>
            <RegisterFilters
              columns={columns}
              filters={filters}
              data={data}
              onChange={(key, value) => filter({ ...filters, [key]: value })}
            />
          </thead>
          <tbody>
            {busy ? (
              <TableBusy columns={columns.length + 1} />
            ) : (
              page.map((row) => (
                <RegisterRow
                  key={row.id || row.Type + row.Name}
                  row={row}
                  columns={columns}
                  onEdit={onEdit}
                />
              ))
            )}
            {!busy && !rows.length && <EmptyRow columns={columns.length + 1} />}
          </tbody>
        </table>
      </div>
      <Pager {...pager} label={"registered " + noun} />
    </section>
  );
}
