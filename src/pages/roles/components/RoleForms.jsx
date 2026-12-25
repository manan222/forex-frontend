import React from "react";
import { Download, Plus } from "lucide-react";
import { rights } from "../../../staticData/data.js";
import { csv } from "../../../documents/csv.js";
import {
  isActive,
  patchRow,
  removeRow,
} from "../../../components/editableRows.js";
import { Pager, usePages } from "../../../components/Pager.jsx";
import { RemoveRowButton } from "../../../components/RemoveRowButton.jsx";
import { RowSelect } from "../../../components/RowSelect.jsx";
import { EmptyRow } from "../../../components/Status.jsx";
import { StatusCheck } from "../../../components/StatusCheck.jsx";
import { newForm, toggleRight } from "../roleRules.js";

function exportForms(role) {
  csv("Role-" + (role.Name || "new") + "-forms", [
    ["Form", ...rights, "Status"],
    ...role.Forms.map((row) => [
      row.Form,
      ...rights.map((right) => (row.Rights?.includes(right) ? "Yes" : "No")),
      isActive(row) ? "Active" : "Inactive",
    ]),
  ]);
}

function FormRow({ row, number, free, readOnly, onChange, onRemove }) {
  const name = row.Form || "Form " + number;
  return (
    <tr className={isActive(row) ? "" : "off"}>
      <td>
        {row._new ? (
          <RowSelect
            label={"Form for row " + number}
            placeholder="Select form…"
            value={row.Form}
            options={free}
            onChange={(Form) => onChange({ Form })}
          />
        ) : (
          <b>{row.Form}</b>
        )}
      </td>
      {rights.map((right) => (
        <td key={right} className="c">
          <input
            type="checkbox"
            aria-label={name + " " + right}
            checked={!!row.Rights?.includes(right)}
            onChange={(e) =>
              onChange({
                Rights: toggleRight(row.Rights, right, e.target.checked),
              })
            }
          />
        </td>
      ))}
      <td className="c">
        <input
          type="checkbox"
          aria-label={name + " all rights"}
          checked={rights.every((right) => row.Rights?.includes(right))}
          onChange={(e) =>
            onChange({ Rights: e.target.checked ? [...rights] : [] })
          }
        />
      </td>
      <td>
        <StatusCheck
          value={row.Status}
          onChange={(Status) => onChange({ Status })}
        />
      </td>
      <td>
        {row._new && !readOnly && (
          <RemoveRowButton name={name} onClick={onRemove} />
        )}
      </td>
    </tr>
  );
}

// Forms tab of a role: one row per registered form with its rights.
export function RoleForms({ role, free, readOnly, onChange }) {
  const list = role.Forms;
  const { rows, start, pager, last } = usePages(list);
  function add(rowsToAdd, base = list) {
    onChange([...base, ...rowsToAdd]);
    last();
  }
  return (
    <>
      <div className="grid-toolbar">
        {!readOnly && (
          <>
            <button
              type="button"
              className="outline"
              disabled={!free.length}
              onClick={() => add([newForm()])}
            >
              <Plus />
              Add form
            </button>
            <button
              type="button"
              className="outline"
              disabled={!free.length}
              onClick={() =>
                add(
                  free.map(newForm),
                  list.filter((row) => row.Form),
                )
              }
            >
              Add all forms
            </button>
          </>
        )}
        <button
          type="button"
          className="outline"
          disabled={!list.length}
          onClick={() => exportForms(role)}
        >
          <Download />
          Export CSV
        </button>
        <small>
          {role.Application
            ? list.filter(isActive).length + " active of " + list.length
            : "Select an application to list its registered forms"}
        </small>
      </div>
      <div className="scroll grid-wrap">
        <table className="grid">
          <thead>
            <tr>
              <th>Form</th>
              {rights.map((right) => (
                <th key={right} className="c">
                  {right}
                </th>
              ))}
              <th className="c">All</th>
              <th>Status</th>
              <th>
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const index = start + i;
              return (
                <FormRow
                  key={index}
                  row={row}
                  number={index + 1}
                  free={free}
                  readOnly={readOnly}
                  onChange={(patch) => onChange(patchRow(list, index, patch))}
                  onRemove={() => onChange(removeRow(list, index))}
                />
              );
            })}
            {!list.length && (
              <EmptyRow columns={rights.length + 4}>
                No forms yet. Add the registered forms this role can open.
              </EmptyRow>
            )}
          </tbody>
        </table>
      </div>
      <Pager {...pager} label="role forms" />
      <p className="hint small">
        Ticking any right also grants View. Set a row inactive to withdraw it
        and keep its history.
      </p>
    </>
  );
}
