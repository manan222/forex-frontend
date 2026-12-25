import React, { useState } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { nextCode } from "../../../commonFunctions/chart.js";
import { TableBusy } from "../../../components/Loaders.jsx";
import { toastOnFail } from "../../../components/notify.js";
import { Pager, usePages } from "../../../components/Pager.jsx";
import { EmptyRow } from "../../../components/Status.jsx";
import { useBusy } from "../../../components/useBusy.js";
import { AccountEditor } from "./AccountEditor.jsx";
import { AccountRow } from "./AccountRow.jsx";
import { LevelFilters } from "./LevelFilters.jsx";

const byCode = (a, b) =>
  a.Code.localeCompare(b.Code, "en", { numeric: true });
const lower = (text) => String(text || "").trim().toLowerCase();

// One level of accounts under `parent`, with inline add and edit. `filters`
// adds the search and sorting that level 5 needs.
export function LevelGrid({
  level,
  parent,
  rows,
  selected,
  can,
  busy,
  filters = false,
  extra,
  onSelect,
  onSave,
  onRead,
}) {
  // The account in the open editor row. A new one has no Code yet.
  const [edit, setEdit] = useState(null),
    [problem, setProblem] = useState(""),
    warn = toastOnFail(setProblem),
    [saving, run] = useBusy();
  const [name, setName] = useState(""),
    [show, setShow] = useState("All"),
    [descending, setDescending] = useState(false);

  const list = filters
    ? rows
        .filter(
          (account) =>
            lower(account.Name).includes(lower(name)) &&
            (show === "All" ||
              (show === "Active") === (account.Status !== "Inactive")),
        )
        .sort((a, b) => (descending ? byCode(b, a) : byCode(a, b)))
    : rows;
  const { rows: page, pager, reset } = usePages(list);
  const editable = level > 1;
  const adding = edit && !edit.Code;
  const columns = 3 + (editable ? 1 : 0) + (extra ? 1 : 0);
  // Null when this level is full under the parent.
  const free = parent && nextCode({ "Chart of accounts": rows }, parent);

  function cancel() {
    setEdit(null);
    warn("");
  }
  function save() {
    const Name = edit.Name.trim();
    if (!Name) return warn("Enter an account name.");
    if (
      rows.some(
        (other) => other.Code !== edit.Code && lower(other.Name) === lower(Name),
      )
    )
      return warn("Name already used at this level under the same parent.");
    run(async () => {
      try {
        await onSave({ ...edit, Name });
        cancel();
      } catch (err) {
        warn(err.message);
      }
    });
  }
  const startEdit = (account) =>
    run(async () => {
      try {
        setEdit({ ...(await onRead(account)) });
        warn("");
      } catch (err) {
        warn(err.message);
      }
    });
  const editor = (code) => (
    <AccountEditor
      key={edit.Code || "new"}
      value={edit}
      code={code}
      level={level}
      extraCell={!!extra}
      busy={saving}
      onChange={setEdit}
      onSave={save}
      onCancel={cancel}
    />
  );
  const addButton = editable && parent && can("Create") && (
    <button
      type="button"
      className="outline small"
      disabled={!!edit || !free}
      title={free ? "" : "This level is full under the parent"}
      onClick={() => setEdit({ Name: "", Status: "Active" })}
    >
      <Plus />
      Add record
    </button>
  );
  const emptyText = () => {
    if (!parent && level > 1) return "Select an account on the level above.";
    return rows.length ? "No accounts match the filter." : "No accounts yet.";
  };
  return (
    <div className="level">
      {filters ? (
        <div className="grid-toolbar">
          {addButton}
          <LevelFilters
            name={name}
            status={show}
            onName={(value) => {
              setName(value);
              reset();
            }}
            onStatus={(value) => {
              setShow(value);
              reset();
            }}
          />
        </div>
      ) : (
        <header>
          <div>
            <h2>Level {level}</h2>
            {parent && (
              <small>
                Under {parent.Code} · {parent.Name}
              </small>
            )}
          </div>
          {addButton}
        </header>
      )}
      <div className="scroll">
        <table className="grid coa-grid">
          <thead>
            <tr>
              {editable && <th className="act">Action</th>}
              {extra && <th />}
              <th>
                {filters ? (
                  <button
                    type="button"
                    className="sort"
                    data-tooltip={descending ? "Sort ascending" : "Sort descending"}
                    aria-label={
                      "Sort by code " +
                      (descending ? "ascending" : "descending")
                    }
                    onClick={() => setDescending(!descending)}
                  >
                    Code {descending ? <ArrowDown /> : <ArrowUp />}
                  </button>
                ) : (
                  "Code"
                )}
              </th>
              <th>Name</th>
              <th>{level === 1 ? "Nature" : "Status"}</th>
            </tr>
          </thead>
          <tbody>
            {busy ? (
              <TableBusy columns={columns} />
            ) : (
              <>
                {adding && editor(free)}
                {page.map((account) =>
                  edit?.Code === account.Code ? (
                    editor(account.Code)
                  ) : (
                    <AccountRow
                      key={account.Code}
                      account={account}
                      actions={editable}
                      selected={selected === account.Code}
                      extra={extra}
                      onSelect={onSelect}
                      onEdit={can("Edit") ? startEdit : null}
                      editDisabled={!!edit || saving}
                    />
                  ),
                )}
                {!list.length && !adding && (
                  <EmptyRow columns={columns}>{emptyText()}</EmptyRow>
                )}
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
      <Pager {...pager} label={"level " + level + " accounts"} />
    </div>
  );
}
