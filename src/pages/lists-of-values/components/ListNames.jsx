import React, { useState } from "react";
import { Plus } from "lucide-react";
import { valuesOf } from "../../../commonFunctions/lists.js";
import { sameText } from "../../../commonFunctions/text.js";
import { TableBusy } from "../../../components/Loaders.jsx";
import { Pager, usePages } from "../../../components/Pager.jsx";
import { EmptyRow } from "../../../components/Status.jsx";
import { useListed } from "../../../components/useListed.js";
import { listUse, usedByOptions } from "../valueRules.js";
import { useAttempt } from "../../../components/useAttempt.js";
import { NewListRow } from "./NewListRow.jsx";

// Active values of a list. Unknown until the server list has been opened.
function countText(data, name) {
  const header = (data.Lookups || []).find((row) => sameText(row.code, name));
  if (header && !header.detailed) return "—";
  const active = valuesOf(data, name).filter((x) => x.Status !== "Inactive");
  return active.length + " active";
}

// Left panel: choose a list or add one.
export function ListNames({ data, names, selected, busy, onChoose, onCreate }) {
  const [adding, setAdding] = useState(false);
  const { error: problem, warn, busy: saving, attempt } = useAttempt();
  const { rows, pager, reset } = usePages(useListed(names));
  function toggleForm(open) {
    setAdding(open);
    warn("");
  }
  function create(name, usedBy) {
    if (!name) return warn("Enter a list name.");
    if (names.some((other) => sameText(other, name)))
      return warn(name + " already exists.");
    if (!usedBy) return warn("Select where the list is used.");
    attempt(async () => {
      await onCreate(name, usedBy);
      toggleForm(false);
      reset();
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
      <div className="scroll list-scroll">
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
                    options={usedByOptions(data)}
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
                    <td className="muted">{listUse(data, name)}</td>
                    <td>{countText(data, name)}</td>
                  </tr>
                ))}
                {!rows.length && !adding && <EmptyRow columns={3} />}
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
