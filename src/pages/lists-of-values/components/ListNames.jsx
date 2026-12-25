import React, { useState } from "react";
import { Plus } from "lucide-react";
import { listUse, valuesOf } from "../../../commonFunctions/lists.js";
import { TableBusy } from "../../../components/Loaders.jsx";
import { toastOnFail } from "../../../components/notify.js";
import { Pager, usePages } from "../../../components/Pager.jsx";
import { useBusy } from "../../../components/useBusy.js";
import { sameName } from "../valueRules.js";
import { NewListRow } from "./NewListRow.jsx";

// Active values of a list. Unknown until the server list has been opened.
function countText(data, name) {
  const header = (data.Lookups || []).find((row) => sameName(row.code, name));
  if (header && !header.detailed) return "—";
  const active = valuesOf(data, name).filter((x) => x.Status !== "Inactive");
  return active.length + " active";
}

// Left panel: choose a list or add one.
export function ListNames({ data, names, selected, busy, onChoose, onCreate }) {
  const [adding, setAdding] = useState(false),
    [problem, setProblem] = useState(""),
    warn = toastOnFail(setProblem),
    [saving, run] = useBusy();
  const { rows, pager, reset } = usePages(names);
  function toggleForm(open) {
    setAdding(open);
    warn("");
  }
  function create(name) {
    if (!name) return warn("Enter a list name.");
    if (names.some((other) => sameName(other, name)))
      return warn(name + " already exists.");
    run(async () => {
      try {
        await onCreate(name);
        toggleForm(false);
        reset();
      } catch (err) {
        warn(err.message);
      }
    });
  }
  return (
    <section className="level">
      <header>
        <h2>Lists</h2>
        {onCreate && (
          <button
            type="button"
            className="outline small"
            disabled={adding}
            onClick={() => toggleForm(true)}
          >
            <Plus />
            Add list
          </button>
        )}
      </header>
      <div className="scroll">
        <table className="grid coa-grid">
          <thead>
            <tr>
              <th>List</th>
              <th>Used by</th>
              <th>Values</th>
            </tr>
          </thead>
          <tbody>
            {busy ? (
              <TableBusy columns={3} />
            ) : (
              <>
                {adding && (
                  <NewListRow
                    busy={saving}
                    onCreate={create}
                    onCancel={() => toggleForm(false)}
                  />
                )}
                {rows.map((name) => (
                  <tr
                    key={name}
                    className={name === selected ? "selected" : ""}
                    onClick={() => onChoose(name)}
                  >
                    <td>
                      <button
                        type="button"
                        className="rowlink"
                        aria-pressed={name === selected}
                        onClick={(e) => {
                          e.stopPropagation();
                          onChoose(name);
                        }}
                      >
                        {name}
                      </button>
                    </td>
                    <td className="muted">{listUse(name)}</td>
                    <td>{countText(data, name)}</td>
                  </tr>
                ))}
              </>
            )}
          </tbody>
        </table>
      </div>
      {problem && (
        <p role="alert" className="inline-alert">
          {problem}
        </p>
      )}
      <Pager {...pager} label="lists" />
    </section>
  );
}
