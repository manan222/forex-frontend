import React from "react";
import { Download, Plus } from "lucide-react";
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
import { newReport } from "../roleRules.js";

function exportReports(role) {
  csv("Role-" + (role.Name || "new") + "-reports", [
    ["Report", "Display name", "Status"],
    ...role.Reports.map((row) => [
      row.Report,
      row.Display || row.Report,
      isActive(row) ? "Active" : "Inactive",
    ]),
  ]);
}

function ReportRow({
  row,
  number,
  free,
  nameOf,
  readOnly,
  onChange,
  onRemove,
}) {
  const name = nameOf(row.Report, row.formId) || "Report " + number;
  return (
    <tr className={isActive(row) ? "" : "off"}>
      <td>
        {row._new ? (
          <RowSelect
            label={"Report for row " + number}
            placeholder="Select report…"
            value={row.Report}
            options={free}
            textOf={nameOf}
            onChange={(Report) => onChange({ Report })}
          />
        ) : (
          <b>{name}</b>
        )}
      </td>
      <td>
        <input
          aria-label={name + " display name"}
          placeholder={nameOf(row.Report, row.formId) || "Same as report"}
          maxLength={60}
          value={row.Display || ""}
          onChange={(e) => onChange({ Display: e.target.value })}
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

function summary(role, free) {
  if (!role.Application && !free.length && !role.Reports.length)
    return "Select an application to list its registered reports";
  if (!free.length && !role.Reports.length)
    return "No reports are registered under " + role.Application;
  const active = role.Reports.filter(isActive).length;
  return active + " active of " + role.Reports.length;
}

// Reports tab of a role: registered reports and the name its users see. Rows hold
// the report name; `nameOf` returns the display name it is registered with.
export function RoleReports({ role, free, nameOf, readOnly, onChange }) {
  const list = role.Reports;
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
              onClick={() => add([newReport()])}
            >
              <Plus />
              Add report
            </button>
            <button
              type="button"
              className="outline"
              onClick={() =>
                add(
                  free.map(newReport),
                  list.filter((row) => row.Report),
                )
              }
            >
              Add all reports
            </button>
          </>
        )}
        <button
          type="button"
          className="outline"
          disabled={!list.length}
          onClick={() => exportReports(role)}
        >
          <Download />
          Export CSV
        </button>
        <small>{summary(role, free)}</small>
      </div>
      <div className="scroll grid-wrap">
        <table className="grid">
          <thead>
            <tr>
              <th>Report</th>
              <th>Display name</th>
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
                <ReportRow
                  key={index}
                  row={row}
                  number={index + 1}
                  free={free}
                  nameOf={nameOf}
                  readOnly={readOnly}
                  onChange={(patch) => onChange(patchRow(list, index, patch))}
                  onRemove={() => onChange(removeRow(list, index))}
                />
              );
            })}
            {!list.length && (
              <EmptyRow columns={4}>
                No reports yet. Users of this role see only the reports listed
                here.
              </EmptyRow>
            )}
          </tbody>
        </table>
      </div>
      <Pager {...pager} label="role reports" />
      <p className="hint small">
        Display name is the label users of this role see on the Reports page.
        Leave it blank to use the report name.
      </p>
    </>
  );
}
