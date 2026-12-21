import React, { useState } from "react";
import {
  Plus,
  Pencil,
  Check,
  X,
  Download,
  ArrowUp,
  ArrowDown,
  Lock,
} from "lucide-react";
import { status } from "../components/Form.jsx";
import { csv } from "../documents/csv.js";
import {
  listNames,
  listUses,
  valuesOf,
  valueProblem,
  suggestCode,
} from "../domain/lists.js";

// Lists of values: pick a list on the left, manage its dropdown values on the right.
export function ListsOfValues({ data, can, update }) {
  const allow = (a) => can("Lists of values", a);
  const [draft, setDraft] = useState(""),
    [newList, setNewList] = useState(null),
    [pick, setPick] = useState(null),
    [edit, setEdit] = useState(null),
    [problem, warn] = useState("");
  const names = [...listNames(data), ...(draft ? [draft] : [])];
  const list = names.includes(pick) ? pick : names[0];
  const values = valuesOf(data, list);
  const all = data["Lists of values"] || [];
  const save = (next, message) =>
    update({ "Lists of values": next }, message, true);
  function choose(name) {
    setPick(name);
    setEdit(null);
    warn("");
  }
  function addList(e) {
    e.preventDefault();
    const name = newList.trim();
    if (!name) return warn("Enter a list name.");
    if (names.some((n) => n.toLowerCase() === name.toLowerCase()))
      return warn(name + " already exists.");
    setDraft(name);
    setNewList(null);
    choose(name);
    setEdit({ Code: "", Value: "", Status: "Active" });
  }
  function commit(e) {
    e?.preventDefault();
    const original = edit.original;
    const value = {
      ...edit,
      // Saving without a code uses the suggested one.
      Code: (
        edit.Code?.trim() ||
        (edit.Value.trim() ? suggestCode(data, list, edit.Value.trim()) : "")
      ).toUpperCase(),
      Value: edit.Value.trim(),
    };
    const message = valueProblem(data, list, value, original);
    if (message) return warn(message);
    const record = {
      List: list,
      Code: value.Code,
      Value: value.Value,
      Status: value.Status,
      Order: original
        ? original.Order
        : Math.max(0, ...values.map((x) => x.Order)) + 1,
      ...(original?.system ? { system: true } : {}),
    };
    save(
      original
        ? all.map((x) => (x === original ? record : x))
        : [...all, record],
      list + " · " + record.Value + (original ? " updated" : " added"),
    );
    if (draft === list) setDraft("");
    setEdit(null);
    warn("");
  }
  function move(x, step) {
    const other = values[values.indexOf(x) + step];
    if (!other) return;
    save(
      all.map((y) =>
        y === x
          ? { ...x, Order: other.Order }
          : y === other
            ? { ...other, Order: x.Order }
            : y,
      ),
      x.Value + " moved " + (step < 0 ? "up" : "down"),
    );
  }
  const key = (e) => {
    if (e.key === "Enter") commit(e);
    if (e.key === "Escape") {
      e.preventDefault();
      setEdit(null);
      warn("");
    }
  };
  const editor = (x) => (
    <tr className="editing" key={x ? x.Value : "new"}>
      <td className="act">
        <button
          type="button"
          className="icon-button save"
          aria-label="Save value"
          onClick={commit}
        >
          <Check />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Cancel edit"
          onClick={() => {
            setEdit(null);
            warn("");
          }}
        >
          <X />
        </button>
      </td>
      <td>
        <input
          autoFocus={!!x?.system}
          className="code-input"
          aria-label={list + " code"}
          maxLength={10}
          value={edit.Code || ""}
          onKeyDown={key}
          onChange={(e) =>
            setEdit({ ...edit, Code: e.target.value.toUpperCase() })
          }
        />
      </td>
      <td>
        <input
          autoFocus={!x?.system}
          aria-label={list + " value"}
          maxLength={60}
          readOnly={x?.system}
          value={edit.Value}
          onKeyDown={key}
          onChange={(e) => setEdit({ ...edit, Value: e.target.value })}
          onBlur={() => {
            // Suggest a code from the description when none is entered.
            if (!edit.Code && edit.Value.trim())
              setEdit({
                ...edit,
                Code: suggestCode(data, list, edit.Value.trim()),
              });
          }}
        />
      </td>
      <td>
        <label className="check status-check">
          <input
            type="checkbox"
            disabled={x?.system}
            checked={edit.Status !== "Inactive"}
            onKeyDown={key}
            onChange={(e) =>
              setEdit({
                ...edit,
                Status: e.target.checked ? "Active" : "Inactive",
              })
            }
          />
          {edit.Status !== "Inactive" ? "Active" : "Inactive"}
        </label>
      </td>
      <td />
    </tr>
  );
  return (
    <div className="coa lov">
      <div className="coa-bar">
        <p>
          Values appear in dropdowns in this order. Switched-off values stay on
          existing records. System values are used by posting rules.
        </p>
        {allow("Export") && (
          <button
            type="button"
            className="outline"
            onClick={() =>
              csv("Lists-of-values", [
                ["List", "Order", "Code", "Description", "Status", "System"],
                ...names.flatMap((n) =>
                  valuesOf(data, n).map((x) => [
                    n,
                    x.Order,
                    x.Code,
                    x.Value,
                    x.Status,
                    x.system ? "Yes" : "No",
                  ]),
                ),
              ])
            }
          >
            <Download />
            Export CSV
          </button>
        )}
      </div>
      <div className="lov-panels">
        <section className="level">
          <header>
            <h2>Lists</h2>
            {allow("Create") && (
              <button
                type="button"
                className="outline small"
                disabled={newList !== null}
                onClick={() => {
                  setNewList("");
                  warn("");
                }}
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
                {newList !== null && (
                  <tr className="editing">
                    <td colSpan={3}>
                      <form className="flex" onSubmit={addList}>
                        <input
                          autoFocus
                          aria-label="New list name"
                          maxLength={40}
                          value={newList}
                          onChange={(e) => setNewList(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              e.preventDefault();
                              setNewList(null);
                              warn("");
                            }
                          }}
                        />
                        <button
                          className="icon-button save"
                          aria-label="Create list"
                        >
                          <Check />
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label="Cancel new list"
                          onClick={() => setNewList(null)}
                        >
                          <X />
                        </button>
                      </form>
                    </td>
                  </tr>
                )}
                {names.map((n) => {
                  const count = valuesOf(data, n).filter(
                    (x) => x.Status !== "Inactive",
                  ).length;
                  return (
                    <tr
                      key={n}
                      className={n === list ? "selected" : ""}
                      onClick={() => choose(n)}
                    >
                      <td>
                        <button
                          type="button"
                          className="rowlink"
                          aria-pressed={n === list}
                          onClick={(e) => {
                            e.stopPropagation();
                            choose(n);
                          }}
                        >
                          {n}
                        </button>
                      </td>
                      <td className="muted">{listUses[n] || "Not used yet"}</td>
                      <td>{count} active</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className="level">
          <header>
            <div>
              <h2>{list}</h2>
              <small>{listUses[list] || "Not connected to a form yet"}</small>
            </div>
            {allow("Create") && (
              <button
                type="button"
                className="outline small"
                disabled={!!edit}
                onClick={() => {
                  setEdit({ Code: "", Value: "", Status: "Active" });
                  warn("");
                }}
              >
                <Plus />
                Add value
              </button>
            )}
          </header>
          <div className="scroll">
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
                {edit && !edit.original && editor(null)}
                {values.map((x, i) =>
                  edit?.original === x ? (
                    editor(x)
                  ) : (
                    <tr
                      key={x.Value}
                      className={x.Status === "Inactive" ? "off" : ""}
                    >
                      <td className="act">
                        {allow("Edit") && (
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={"Edit " + x.Value}
                            disabled={!!edit}
                            onClick={() => {
                              setEdit({ ...x, original: x });
                              warn("");
                            }}
                          >
                            <Pencil />
                          </button>
                        )}
                      </td>
                      <td className="code">{x.Code}</td>
                      <td>
                        {x.Value}
                        {x.system && (
                          <span
                            className="tab-count system"
                            title="Used by posting rules"
                          >
                            <Lock aria-hidden="true" />
                            System
                          </span>
                        )}
                      </td>
                      <td>
                        {status(
                          x.Status === "Inactive" ? "Inactive" : "Active",
                        )}
                      </td>
                      <td>
                        {allow("Edit") && (
                          <span className="flex order">
                            <button
                              type="button"
                              className="icon-button"
                              aria-label={"Move " + x.Value + " up"}
                              disabled={!!edit || i === 0}
                              onClick={() => move(x, -1)}
                            >
                              <ArrowUp />
                            </button>
                            <button
                              type="button"
                              className="icon-button"
                              aria-label={"Move " + x.Value + " down"}
                              disabled={!!edit || i === values.length - 1}
                              onClick={() => move(x, 1)}
                            >
                              <ArrowDown />
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  ),
                )}
                {!values.length && !edit && (
                  <tr>
                    <td colSpan={5} className="empty">
                      No values yet. Add the first value for this list.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {problem && (
            <p role="alert" className="inline-alert">
              {problem}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
