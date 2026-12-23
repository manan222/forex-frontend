import React, { useState } from "react";
import {
  Plus,
  Pencil,
  Check,
  X,
  Download,
  Layers,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { Modal, Pager, usePages, status } from "../components/Form.jsx";
import { TableBusy } from "../components/Loaders.jsx";
import { toastOnFail } from "../components/notify.js";
import { csv } from "../documents/csv.js";
import {
  chartOf,
  childrenOf,
  roots,
  nextCode,
  lineage,
  LEVELS,
} from "../domain/chart.js";

const natureLabel = {
  Assets: "Asset",
  Liabilities: "Liability",
  Equity: "Equity",
  Income: "Income",
  Expenses: "Expense",
};

// One level of accounts with inline add and edit.
function LevelGrid({
  level,
  parent,
  rows,
  selected,
  onSelect,
  can,
  onSave,
  onEdit,
  extra,
  filters = false,
  heading = true,
  busy,
}) {
  const [edit, setEdit] = useState(null),
    [problem, setProblem] = useState(""),
    warn = toastOnFail(setProblem),
    [q, search] = useState(""),
    [show, filter] = useState("All"),
    [desc, sort] = useState(false);
  let list = rows;
  if (filters)
    list = rows
      .filter(
        (a) =>
          a.Name.toLowerCase().includes(q.trim().toLowerCase()) &&
          (show === "All" || (show === "Active") === (a.Status !== "Inactive")),
      )
      .sort((a, b) =>
        desc
          ? b.Code.localeCompare(a.Code, "en", { numeric: true })
          : a.Code.localeCompare(b.Code, "en", { numeric: true }),
      );
  const { rows: page, pager, reset } = usePages(list);
  const editable = level > 1;
  const adding = edit && !edit.Code;
  // Only this parent's rows are needed to find the next free code.
  const next = parent && nextCode({ "Chart of accounts": rows }, parent);
  async function commit(e) {
    e?.preventDefault();
    const name = edit.Name.trim();
    if (!name) return warn("Enter an account name.");
    if (
      rows.some(
        (a) =>
          a.Code !== edit.Code &&
          a.Name.trim().toLowerCase() === name.toLowerCase(),
      )
    )
      return warn("Name already used at this level under the same parent.");
    try {
      const result = await onSave({ ...edit, Name: name });
      if (result) return warn(result);
      warn("");
      setEdit(null);
    } catch (err) {
      warn(err.message);
    }
  }
  const key = (e) => {
    if (e.key === "Enter") commit(e);
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setEdit(null);
      warn("");
    }
  };
  const editor = (a) => (
    <tr className="editing" key={a?.Code || "new"}>
      <td>
        <button
          type="button"
          className="icon-button save"
          aria-label="Save account"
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
      {extra && <td />}
      <td className="code">{a?.Code || next || "—"}</td>
      <td>
        <input
          autoFocus
          aria-label={"Level " + level + " account name"}
          maxLength={80}
          value={edit.Name}
          onKeyDown={key}
          onChange={(e) => setEdit({ ...edit, Name: e.target.value })}
        />
      </td>
      <td>
        <label className="check status-check">
          <input
            type="checkbox"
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
    </tr>
  );
  return (
    <div className="level">
      {heading && (
        <header>
          <div>
            <h2>Level {level}</h2>
            {parent && (
              <small>
                Under {parent.Code} · {parent.Name}
              </small>
            )}
          </div>
          {editable && parent && can("Create") && (
            <button
              type="button"
              className="outline small"
              disabled={!!edit || !next}
              title={next ? "" : "This level is full under the parent"}
              onClick={() => setEdit({ Name: "", Status: "Active" })}
            >
              <Plus />
              Add record
            </button>
          )}
        </header>
      )}
      {filters && (
        <div className="grid-toolbar">
          {can("Create") && (
            <button
              type="button"
              className="outline small"
              disabled={!!edit || !next}
              onClick={() => setEdit({ Name: "", Status: "Active" })}
            >
              <Plus />
              Add record
            </button>
          )}
          <input
            type="search"
            aria-label="Filter level 5 by name"
            placeholder="Filter by name…"
            value={q}
            onChange={(e) => {
              search(e.target.value);
              reset();
            }}
          />
          <div className="seg" role="group" aria-label="Status filter">
            {["All", "Active", "Inactive"].map((s) => (
              <button
                type="button"
                key={s}
                aria-pressed={show === s}
                className={show === s ? "on" : ""}
                onClick={() => {
                  filter(s);
                  reset();
                }}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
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
                    aria-label={
                      "Sort by code " + (desc ? "ascending" : "descending")
                    }
                    onClick={() => sort(!desc)}
                  >
                    Code {desc ? <ArrowDown /> : <ArrowUp />}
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
              <TableBusy columns={(extra ? 5 : 4) - (editable ? 0 : 1)} />
            ) : (
            <>
            {adding && editor(null)}
            {page.map((a) =>
              edit?.Code === a.Code ? (
                editor(a)
              ) : (
                <tr
                  key={a.Code}
                  className={
                    (selected === a.Code ? "selected " : "") +
                    (a.Status === "Inactive" ? "off" : "")
                  }
                  onClick={onSelect ? () => onSelect(a.Code) : undefined}
                >
                  {editable && (
                    <td className="act">
                      {can("Edit") && (
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={"Edit " + a.Name}
                          disabled={!!edit}
                          onClick={async (e) => {
                            e.stopPropagation();
                            try {
                              const row = onEdit ? await onEdit(a) : a;
                              setEdit({ ...row });
                            } catch (err) {
                              warn(err.message);
                            }
                          }}
                        >
                          <Pencil />
                        </button>
                      )}
                    </td>
                  )}
                  {extra && <td>{extra(a)}</td>}
                  <td className="code">{a.Code}</td>
                  <td>
                    {onSelect ? (
                      <button
                        type="button"
                        className="rowlink"
                        aria-pressed={selected === a.Code}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelect(a.Code);
                        }}
                      >
                        {a.Name}
                      </button>
                    ) : (
                      a.Name
                    )}
                  </td>
                  <td>
                    {level === 1
                      ? natureLabel[a.Nature]
                      : status(a.Status === "Inactive" ? "Inactive" : "Active")}
                  </td>
                </tr>
              ),
            )}
            {!busy && !list.length && !adding && (
              <tr>
                <td
                  colSpan={(extra ? 5 : 4) - (editable ? 0 : 1)}
                  className="empty"
                >
                  {parent || level === 1
                    ? rows.length
                      ? "No accounts match the filter."
                      : "No accounts yet."
                    : "Select an account on the level above."}
                </td>
              </tr>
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

export function ChartOfAccounts({
  data,
  can,
  update,
  busy,
  save,
  loadAccount,
  loadChildren,
}) {
  const [pick, setPick] = useState({}),
    [five, open] = useState(null);
  const allow = (a) => can("Chart of accounts", a);
  const l1 = roots(data);
  const choose = (list, code) =>
    list.find((a) => a.Code === code)?.Code || list[0]?.Code;
  const s1 = choose(l1, pick[1]),
    l2 = s1 ? childrenOf(data, s1) : [],
    s2 = choose(l2, pick[2]),
    l3 = s2 ? childrenOf(data, s2) : [],
    s3 = choose(l3, pick[3]),
    l4 = s3 ? childrenOf(data, s3) : [],
    s4 = choose(l4, pick[4]);
  const find = (code) => chartOf(data).find((a) => a.Code === code);
  const select = (level) => async (code) => {
    const next = { ...pick, [level]: code };
    for (let l = level + 1; l <= LEVELS; l++) delete next[l];
    setPick(next);
    const account = find(code);
    if (loadChildren && account && account.Level < LEVELS)
      await loadChildren(account);
  };
  function saveUnder(parent) {
    return async (edit) => {
      if (save) return save(edit, parent);
      const list = chartOf(data);
      if (edit.Code) {
        update(
          {
            "Chart of accounts": list.map((a) =>
              a.Code === edit.Code
                ? { ...a, Name: edit.Name, Status: edit.Status }
                : a,
            ),
          },
          edit.Code + " · " + edit.Name + " updated",
          true,
        );
        return "";
      }
      const Code = nextCode(data, parent);
      if (!Code) return "This level is full under " + parent.Name + ".";
      update(
        {
          "Chart of accounts": [
            ...list,
            {
              Code,
              Name: edit.Name,
              Nature: parent.Nature,
              Parent: parent.Code,
              Level: parent.Level + 1,
              Status: edit.Status || "Active",
            },
          ],
        },
        Code + " · " + edit.Name + " added",
        true,
      );
      return "";
    };
  }
  const level5 = five && find(five);
  return (
    <div className="coa">
      <div className="coa-bar">
        <p>
          Select an account to see the level below. Level 5 accounts take
          postings; open them from a level 4 row.
        </p>
        {allow("Export") && (
          <button
            type="button"
            className="outline"
            onClick={() =>
              csv("Chart-of-accounts", [
                ["Level", "Code", "Name", "Nature", "Parent", "Status"],
                ...[...chartOf(data)]
                  .sort((a, b) =>
                    a.Code.localeCompare(b.Code, "en", { numeric: true }),
                  )
                  .map((a) => [
                    a.Level,
                    a.Code,
                    a.Name,
                    a.Nature,
                    a.Parent,
                    a.Status || "Active",
                  ]),
              ])
            }
          >
            <Download />
            Export CSV
          </button>
        )}
      </div>
      <div className="coa-panels">
        <section>
          <LevelGrid
            level={1}
            rows={l1}
            selected={s1}
            onSelect={select(1)}
            can={allow}
            busy={busy}
          />
        </section>
        <section>
          <LevelGrid
            key={"2" + s1}
            level={2}
            parent={find(s1)}
            rows={l2}
            selected={s2}
            onSelect={select(2)}
            can={allow}
            onSave={saveUnder(find(s1))}
            onEdit={loadAccount}
            busy={busy}
          />
        </section>
        <section>
          <LevelGrid
            key={"3" + s2}
            level={3}
            parent={find(s2)}
            rows={l3}
            selected={s3}
            onSelect={select(3)}
            can={allow}
            onSave={saveUnder(find(s2))}
            onEdit={loadAccount}
            busy={busy}
          />
        </section>
        <section>
          <LevelGrid
            key={"4" + s3}
            level={4}
            parent={find(s3)}
            rows={l4}
            selected={s4}
            onSelect={select(4)}
            can={allow}
            onSave={saveUnder(find(s3))}
            onEdit={loadAccount}
            busy={busy}
            extra={(a) => {
              const n = childrenOf(data, a.Code).length;
              return (
                <button
                  type="button"
                  className="outline small level5"
                  aria-label={"Open level 5 accounts under " + a.Name}
                  onClick={async (e) => {
                    e.stopPropagation();
                    await select(4)(a.Code);
                    if (loadChildren) await loadChildren(a);
                    open(a.Code);
                  }}
                >
                  <Layers />
                  Level 5<span className="tab-count">{n}</span>
                </button>
              );
            }}
          />
        </section>
      </div>
      {level5 && (
        <Modal
          wide
          title={"Level 5 · " + level5.Code + " " + level5.Name}
          close={() => open(null)}
        >
          <div className="fields lineage">
            {lineage(data, level5.Code).map((a) => (
              <label key={a.Code}>
                <span className="label-text">Level {a.Level}</span>
                <input readOnly value={a.Code + " · " + a.Name} />
              </label>
            ))}
          </div>
          <LevelGrid
            level={5}
            parent={level5}
            rows={childrenOf(data, level5.Code)}
            can={allow}
            filters
            heading={false}
            busy={busy}
            onSave={saveUnder(level5)}
            onEdit={loadAccount}
          />
          <footer>
            <button type="button" onClick={() => open(null)}>
              Close
            </button>
          </footer>
        </Modal>
      )}
    </div>
  );
}
