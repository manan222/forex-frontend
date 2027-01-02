import React, { useState } from "react";
import { Plus } from "lucide-react";
import { nextCode } from "../../../commonFunctions/chart.js";
import { lower, sameText } from "../../../commonFunctions/text.js";
import { TableBusy } from "../../../components/Loaders.jsx";
import { Pager, usePages } from "../../../components/Pager.jsx";
import { SortButton } from "../../../components/SortButton.jsx";
import { EmptyRow } from "../../../components/Status.jsx";
import { useListed } from "../../../components/useListed.js";
import { useAttempt } from "../../../components/useAttempt.js";
import { AccountEditor } from "./AccountEditor.jsx";
import { AccountRow } from "./AccountRow.jsx";
import { LevelFilters } from "./LevelFilters.jsx";

const byCode = (a, b) => a.Code.localeCompare(b.Code, "en", { numeric: true });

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
  const [edit, setEdit] = useState(null);
  const { error: problem, warn, busy: saving, attempt } = useAttempt();
  const [name, setName] = useState(""),
    [show, setShow] = useState("All"),
    [descending, setDescending] = useState(false);

  const listed = useListed(rows);
  // An open editor row stays, with what was typed in it.
  const shown = edit ? rows : listed;
  const list = filters
    ? shown
        .filter(
          (account) =>
            lower(account.Name).includes(lower(name)) &&
            (show === "All" ||
              (show === "Active") === (account.Status !== "Inactive")),
        )
        .sort((a, b) => (descending ? byCode(b, a) : byCode(a, b)))
    : shown;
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
        (other) => other.Code !== edit.Code && sameText(other.Name, Name),
      )
    )
      return warn("Name already used at this level under the same parent.");
    attempt(async () => {
      await onSave({ ...edit, Name });
      cancel();
    });
  }
  const startEdit = (account) =>
    attempt(async () => {
      setEdit({ ...(await onRead(account)) });
      warn("");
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
  // Undefined shows the usual "No Records Found".
  const hint =
    !parent && level > 1 ? "Select an account on the level above." : undefined;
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
              {/* `extra` is a second button column, under the same title. */}
              {(editable || extra) && (
                <th className="act" colSpan={editable && extra ? 2 : 1}>
                  Action
                </th>
              )}
              <th>
                {filters ? (
                  <SortButton
                    label="Code"
                    descending={descending}
                    onChange={setDescending}
                  />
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
                  <EmptyRow columns={columns}>{hint}</EmptyRow>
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
