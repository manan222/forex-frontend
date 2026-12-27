import React, { useState } from "react";
import { Plus } from "lucide-react";
import { suggestCode, valuesOf } from "../../../commonFunctions/lists.js";
import { TableBusy } from "../../../components/Loaders.jsx";
import { Pager, usePages } from "../../../components/Pager.jsx";
import { EmptyRow } from "../../../components/Status.jsx";
import { useListed } from "../../../components/useListed.js";
import { useAttempt } from "../../../components/useAttempt.js";
import { NOT_USED, blankValue, listUse, valueRecord } from "../valueRules.js";
import { ValueEditor } from "./ValueEditor.jsx";
import { ValueRow } from "./ValueRow.jsx";

// Right panel: the values of one list. Render it with key={list}, so opening
// another list starts without an open editor.
export function ListValues({ data, list, isNew, busy, can, onSave }) {
  const values = valuesOf(data, list);
  const [edit, setEdit] = useState(isNew && !values.length ? blankValue : null),
    [original, setOriginal] = useState(undefined); // Row in the open editor.
  const { error: problem, warn, busy: saving, attempt } = useAttempt();
  const listed = useListed(values);
  // An open editor row stays, with what was typed in it.
  const { rows, start, pager, last } = usePages(edit ? values : listed);
  const all = data["Lists of values"] || [];
  const canEdit = can("Edit");

  function openEditor(value, row) {
    setEdit(value);
    setOriginal(row);
    warn("");
  }
  const save = () =>
    attempt(async () => {
      const record = valueRecord(data, list, edit, original);
      await onSave(
        original
          ? all.map((row) => (row === original ? record : row))
          : [...all, record],
        list + " · " + record.Value + (original ? " updated" : " added"),
      );
      if (!original) last(); // New values go to the end of the list.
      openEditor(null);
    });
  const move = (row, step) =>
    attempt(async () => {
      const other = values[values.indexOf(row) + step];
      if (!other) return;
      const swapped = new Map([
        [row, { ...row, Order: other.Order }],
        [other, { ...other, Order: row.Order }],
      ]);
      await onSave(
        all.map((item) => swapped.get(item) || item),
        row.Value + " moved " + (step < 0 ? "up" : "down"),
      );
    });
  const editor = () => (
    <ValueEditor
      key="editor"
      list={list}
      value={edit}
      original={original}
      busy={saving}
      suggest={(name) => suggestCode(data, list, name)}
      onChange={setEdit}
      onSave={save}
      onCancel={() => openEditor(null)}
    />
  );
  const use = listUse(data, list);
  return (
    <section className="level">
      <header>
        <div>
          <h2>{list} Values</h2>
          <small>
            {use === NOT_USED ? "Not connected to a form yet" : use}
          </small>
        </div>
        {can("Create") && (
          <button
            type="button"
            className="outline small"
            disabled={!!edit}
            onClick={() => openEditor(blankValue)}
          >
            <Plus />
            Add value
          </button>
        )}
      </header>
      <div className="scroll list-scroll">
        <table className="grid coa-grid">
          <thead>
            <tr>
              <th className="act">Action</th>
              <th>Code</th>
              <th>Description</th>
              <th>Status</th>
              <th>Order</th>
            </tr>
          </thead>
          <tbody>
            {busy ? (
              <TableBusy columns={5} />
            ) : (
              <>
                {edit && !original && editor()}
                {rows.map((row, i) =>
                  edit && original === row ? (
                    editor()
                  ) : (
                    <ValueRow
                      key={row.Code + "-" + (row.lineId || 0)}
                      value={row}
                      first={start + i === 0}
                      last={start + i === values.length - 1}
                      canEdit={canEdit}
                      disabled={!!edit || saving}
                      onEdit={() => openEditor({ ...row }, row)}
                      onMove={(step) => move(row, step)}
                    />
                  ),
                )}
                {!rows.length && !edit && <EmptyRow columns={5} />}
              </>
            )}
          </tbody>
        </table>
      </div>
      <Pager {...pager} label="values" />
      {problem && (
        <p role="alert" className="inline-alert">
          {problem}
        </p>
      )}
    </section>
  );
}
