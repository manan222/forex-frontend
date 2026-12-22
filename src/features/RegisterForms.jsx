import React, { useState } from "react";
import { Download, ArrowUp, ArrowDown, Pencil } from "lucide-react";
import { applications } from "../demo/data.js";
import { Pager, status, usePages } from "../components/Form.jsx";
import { TableBusy } from "../components/Loaders.jsx";
import { csv } from "../documents/csv.js";

const columns = [
  ["Prompt", "Prompt"],
  ["Name", "Form name"],
  ["Trans type", "Trans type"],
  ["Type", "Form type"],
  ["Application", "Application"],
  ["Linked", "Linked"],
  ["Status", "Status"],
];

// Form & report register: every column has a filter, as on the legacy screen.
export function RegisterForms({ data, can, edit, busy }) {
  const [f, setF] = useState({}),
    [desc, sort] = useState(false);
  const has = (x, k) =>
    String(x[k] || "")
      .toLowerCase()
      .includes((f[k] || "").trim().toLowerCase());
  const source = data["Registered forms"] || [];
  const filtered = source
    .filter(
      (x) =>
        has(x, "Prompt") &&
        has(x, "Name") &&
        has(x, "Trans type") &&
        (!f.Type || x.Type === f.Type) &&
        (!f.Application || x.Application === f.Application) &&
        (!f.Linked || (x.Linked || "No") === f.Linked) &&
        (!f.Status || (f.Status === "Yes") === (x.Status !== "Inactive")),
    )
    .sort(
      (a, b) =>
        (desc ? -1 : 1) *
        (a.Prompt || a.Name).localeCompare(b.Prompt || b.Name),
    );
  const { rows: list, pager, reset } = usePages(filtered);
  const set = (k, v) => {
    setF({ ...f, [k]: v });
    reset();
  };
  const yesNo = (k, label) => (
    <div className="seg" role="group" aria-label={label + " filter"}>
      {["", "Yes", "No"].map((v) => (
        <button
          type="button"
          key={v || "all"}
          aria-pressed={(f[k] || "") === v}
          className={(f[k] || "") === v ? "on" : ""}
          onClick={() => set(k, v)}
        >
          {v || "All"}
        </button>
      ))}
    </div>
  );
  const text = (k, label) => (
    <input
      type="search"
      aria-label={"Filter by " + label.toLowerCase()}
      value={f[k] || ""}
      onChange={(e) => set(k, e.target.value)}
    />
  );
  const pick = (k, label, options) => (
    <select
      aria-label={"Filter by " + label.toLowerCase()}
      value={f[k] || ""}
      onChange={(e) => set(k, e.target.value)}
    >
      <option value="">All</option>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
  return (
    <section className="register">
      <header>
        <small>
          {busy
            ? "Loading…"
            : filtered.length +
              " of " +
              (data["Registered forms"]?.length || 0) +
              " forms and reports"}
        </small>
        <div className="flex">
          {can("Registered forms", "Print") && (
            <button
              className="outline"
              onClick={() =>
                csv("Form-and-report-register", [
                  columns.map(([, label]) => label),
                  ...filtered.map((x) =>
                    columns.map(([k]) =>
                      k === "Linked" ? x.Linked || "No" : x[k] || "",
                    ),
                  ),
                ])
              }
            >
              <Download />
              Export CSV
            </button>
          )}
        </div>
      </header>
      <div className="scroll">
        <table className="grid register-grid">
          <thead>
            <tr>
              <th className="act">Action</th>
              {columns.map(([k, label]) => (
                <th key={k}>
                  {k === "Prompt" ? (
                    <button
                      type="button"
                      className="sort"
                      aria-label={
                        "Sort by prompt " + (desc ? "ascending" : "descending")
                      }
                      onClick={() => sort(!desc)}
                    >
                      Prompt {desc ? <ArrowDown /> : <ArrowUp />}
                    </button>
                  ) : (
                    label
                  )}
                </th>
              ))}
            </tr>
            <tr className="filters-row">
              <th />
              <th>{text("Prompt", "Prompt")}</th>
              <th>{text("Name", "Form name")}</th>
              <th>{text("Trans type", "Trans type")}</th>
              <th>{pick("Type", "Form type", ["Form", "Report"])}</th>
              <th>{pick("Application", "Application", applications)}</th>
              <th>{yesNo("Linked", "Linked")}</th>
              <th>{yesNo("Status", "Active")}</th>
            </tr>
          </thead>
          <tbody>
            {busy ? (
              <TableBusy columns={8} />
            ) : (
            <>
            {list.map((x) => (
              <tr
                key={x.id || x.Type + x.Name}
                className={x.Status === "Inactive" ? "off" : ""}
              >
                <td className="act">
                  {can("Registered forms", "Edit") && (
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={"Edit " + (x.Prompt || x.Name)}
                      onClick={() => edit(x)}
                    >
                      <Pencil />
                    </button>
                  )}
                </td>
                <td>{x.Prompt || x.Name}</td>
                <td className="muted">{x.Name}</td>
                <td>{x["Trans type"] || "—"}</td>
                <td>{x.Type}</td>
                <td>{x.Application}</td>
                <td>{x.Linked || "No"}</td>
                <td>
                  {status(x.Status === "Inactive" ? "Inactive" : "Active")}
                </td>
              </tr>
            ))}
            {!list.length && (
              <tr>
                <td colSpan={8} className="empty">
                  No forms or reports match the filters.
                </td>
              </tr>
            )}
            </>
            )}
          </tbody>
        </table>
      </div>
      <Pager {...pager} label="registered forms" />
    </section>
  );
}
