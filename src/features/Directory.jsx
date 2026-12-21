import { usdCents, cents } from "../domain/usd.js";

import React, { useEffect, useRef, useState } from "react";

import {
  dateKey,
  fmt,
  masters,
  modules,
  applications,
  reportNames,
  formApplication,
  kinds,
} from "../demo/data.js";
export const registerLabels = {
  Type: "Form type",
  Name: "Form name",
  "Trans type": "Trans type",
};
import { roleNames } from "../domain/access.js";
import { postingAccounts } from "../domain/chart.js";
import { lov } from "../domain/lists.js";
import { balances, journal } from "../domain/ledger.js";
import { Modal, Field, Pager, status, userPageSizes } from "../components/Form.jsx";
import { listUsersPage } from "../services/deltaApi.js";

export function Editor({ name, row, data, save, close }) {
  const newBank = name === "Banks" && !row.Name;
  const opening = name === "Banks" || name === "Opening balances";
  let [v, set] = useState(
      newBank
        ? {
            Currency: "USD",
            "Bank type": "Bank",
            Use: "Transfer",
            "Opening date": dateKey(),
            "Opening balance": 0,
            usdRate: 1,
            "Display on reports": "Yes",
            "Operating unit": "Head office",
            Status: "Active",
          }
        : opening
          ? {
              ...row,
              ...(name === "Banks"
                ? {
                    "Operating unit": row["Operating unit"] || "Head office",
                    "Opening date": row["Opening date"] || dateKey(),
                    "GL code": row["GL code"] || "0000",
                  }
                : {}),
              usdRate:
                row.Currency === "USD"
                  ? 1
                  : (row.usdRate ??
                    (row["Exchange rate"]
                      ? +(3675.5 / row["Exchange rate"]).toFixed(10)
                      : "")),
            }
          : name === "Registered forms" && !row.Name
            ? { Type: "Form", Status: "Active", Linked: "No" }
            : row,
    ),
    [err, error] = useState("");
  let change = (k, value) =>
    set({
      ...v,
      [k]: value,
      ...(name === "Registered forms" && k === "Type" ? { Name: "" } : {}),
      ...(name === "Registered forms" && k === "Name"
        ? {
            ...(!v.Application
              ? { Application: formApplication[value] || "Management" }
              : {}),
            ...(!v.Prompt?.trim() || v.Prompt === v.Name
              ? { Prompt: value }
              : {}),
          }
        : {}),
      ...(opening && k === "Currency"
        ? { usdRate: value === "USD" ? 1 : "" }
        : {}),
    });
  const accounts = data["Chart of accounts"];
  const options = {
    companies: data.Companies.map((c) => c.Name),
    parents: [
      "Root",
      ...accounts
        .filter((a) => a.Level < 5 && a.Code !== row.Code)
        .map((a) => a.Code),
    ],
    accounts: postingAccounts(data).map((a) => a.Code),
    applications,
    transtypes: kinds,
    registrable: [
      ...(row.Name ? [row.Name] : []),
      ...(v.Type === "Report" ? reportNames : modules).filter(
        (n) =>
          !(data["Registered forms"] || []).some(
            (x) => x.Type === v.Type && x.Name === n,
          ),
      ),
    ],
  };
  function submit(e) {
    e.preventDefault();
    for (let key of [
      "Code",
      "Username",
      "Bank code",
      "Account number",
      "GL code",
      "Name",
    ])
      if (
        v[key] &&
        data[name].some(
          (o) =>
            o !== row &&
            o[key]?.trim().toLowerCase() === v[key].trim().toLowerCase() &&
            (name !== "Beneficiaries" ||
              key !== "Name" ||
              o.Company === v.Company),
        )
      )
        return error(key + " must be unique");
    if (opening) {
      const amount =
        name === "Banks" ? +v["Opening balance"] : v.Debit - v.Credit;
      if (
        !(v.usdRate > 0) ||
        (amount && !(usdCents(cents(Math.abs(amount)), v.usdRate) > 0))
      )
        return error(
          "Enter a valid USD conversion rate for this opening balance.",
        );
    }
    if (
      name === "Banks" &&
      Object.values(v).some((x) => typeof x === "string" && !x.trim())
    )
      return error(
        "Complete all bank details and enter a positive exchange rate.",
      );
    if (v.From > v.Until) return error("Check access dates");
    if (
      name === "Registered forms" &&
      v.Type === "Form" &&
      v.Status === "Inactive" &&
      ["Registered forms", "Roles", "Users"].includes(v.Name)
    )
      return error(
        "Keep " + v.Name + " active so administrators can manage access.",
      );

    if (name === "Chart of accounts") {
      let parent = accounts.find((a) => a.Code === v.Parent);
      if (parent && parent.Nature !== v.Nature)
        return error("Use the same nature as the parent account.");
      v.Level = (parent?.Level || 0) + 1;
    }
    Promise.resolve(save(v)).catch((err) => error(err.message));
  }
  return (
    <Modal
      title={newBank ? "Add bank account" : name}
      close={close}
      wide={name === "Banks"}
    >
      <form onSubmit={submit}>
        <div className="fields">
          {Object.entries(masters[name]).map(([k, t]) => {
            return (
              <Field
                key={k}
                label={
                  opening && k === "usdRate"
                    ? (v.Currency || "Units") + " per USD"
                    : name === "Banks" && k === "Name"
                      ? "Bank account name"
                      : name === "Registered forms"
                        ? registerLabels[k] || k
                        : k
                }
                type={
                  t === "optional" || String(t).startsWith("lov:") ? "text" : t
                }
                optional={t === "optional" || t === "transtypes"}
                options={
                  Array.isArray(t)
                    ? t
                    : String(t).startsWith("lov:")
                      ? lov(data, t.slice(4), row[k])
                      : options[t]
                }
                value={v[k]}
                readOnly={opening && k === "usdRate" && v.Currency === "USD"}
                disabled={
                  (!!row[k] &&
                    ["Name", "Code", "Parent", "Nature", "Username"].includes(
                      k,
                    )) ||
                  (name === "Registered forms" && !!row.Name && k === "Type")
                }
                onChange={(x) => change(k, x)}
              />
            );
          })}
        </div>
        {err && <p role="alert">{err}</p>}
        <footer>
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary">
            {newBank ? "Save bank account" : "Save changes"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
function withLocalUser(user, local) {
  const match = local.find(
    (row) =>
      (user.id && row.id === user.id) ||
      row.Username?.toLowerCase() === user.Username.toLowerCase(),
  );
  return {
    ...match,
    ...user,
    Roles: user.Roles?.length ? user.Roles : match?.Roles || [],
  };
}
export function Directory({ data, name, edit, can, update }) {
  let [q, set] = useState(""),
    [year, yearSet] = useState(new Date().getFullYear()),
    [page, setPage] = useState(1),
    [size, setSize] = useState(2),
    [remote, setRemote] = useState(null),
    [busy, setBusy] = useState(name === "Users"),
    [loadError, setLoadError] = useState("");
  const knownTotal = useRef(0);
  useEffect(() => {
    if (name !== "Users") return;
    let live = true;
    setBusy(true);
    listUsersPage({ pageNumber: page, pageSize: size })
      .then((result) => {
        if (!live) return;
        const grew =
          knownTotal.current > 0 && result.totalRecords > knownTotal.current;
        knownTotal.current = result.totalRecords;
        setRemote(result);
        setLoadError("");
        if (grew && page !== result.totalPages) setPage(result.totalPages);
        else if (result.pageNumber && result.pageNumber !== page)
          setPage(result.pageNumber);
      })
      .catch((err) => {
        if (!live) return;
        setRemote(null);
        setLoadError(err.message);
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, [name, page, size, data.Users]);
  if (name === "Calendar")
    return (
      <section>
        <header>
          <h2>Accounting periods</h2>
          <select value={year} onChange={(e) => yearSet(+e.target.value)}>
            {[year - 1, year, year + 1].map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </header>
        {Array.from({ length: 12 }, (_, i) => {
          let key = year + "-" + String(i + 1).padStart(2, "0");
          return (
            <div className="period" key={key}>
              {new Date(year, i, 1).toLocaleDateString("en", {
                month: "long",
                year: "numeric",
              })}
              <select
                aria-label={key}
                disabled={!can(name, "Edit")}
                value={data.Calendar[key] || "Open"}
                onChange={(e) =>
                  update({
                    Calendar: { ...data.Calendar, [key]: e.target.value },
                  })
                }
              >
                {["Open", "Closed", "Not started"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
          );
        })}
      </section>
    );
  const totals =
    name === "Banks"
      ? balances(journal(data).filter((l) => l.date <= dateKey()))
      : [];
  let columns =
    name === "Banks"
      ? [
          "Bank code",
          "Name",
          "Account title",
          "Currency",
          "Balance",
          "Use",
          "Status",
        ]
      : name === "Users"
        ? ["Username", "First name", "Last name", "Email", "Roles", "Status"]
        : name === "Roles"
          ? ["Name", "Application", "Description", "Forms", "Reports", "Users"]
          : Object.keys(masters[name]).slice(0, 5);
  const source =
    name === "Users"
      ? remote
        ? remote.users.map((user) => withLocalUser(user, data.Users))
        : loadError
          ? data.Users.slice((page - 1) * size, page * size)
          : []
      : data[name];
  let list = source.filter((o) =>
    JSON.stringify(o).toLowerCase().includes(q.toLowerCase()),
  );
  const total =
    name === "Users"
      ? remote
        ? remote.totalRecords
        : loadError
          ? data.Users.length
          : 0
      : data[name].length;
  return (
    <section>
      <header>
        <input
          type="search"
          placeholder={"Search " + name.toLowerCase() + "…"}
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        {busy && name === "Users" ? "Loading…" : total + " records"}
      </header>
      {name === "Users" && loadError && (
        <p role="alert">{loadError}</p>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c}>{c === "usdRate" ? "Units / USD" : c}</th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((o, i) => (
              <tr key={o.id || o.Username || o.Name || i}>
                {columns.map((c) => (
                  <td key={c}>
                    {c === "usdRate" ? (
                      o.Currency === "USD" ? (
                        1
                      ) : (
                        (o.usdRate ?? fmt(3675.5 / o["Exchange rate"], 6))
                      )
                    ) : c === "Balance" ? (
                      fmt(
                        (totals.find(
                          (t) =>
                            t.account ===
                              (o.Use === "Desk" ? "Desk · " : "Bank · ") +
                                o.Name && t.currency === o.Currency,
                        )?.units || 0) / 100,
                      )
                    ) : c === "Roles" ? (
                      <span className="role-chips">
                        {roleNames(o).map((n) => (
                          <span key={n}>{n}</span>
                        ))}
                      </span>
                    ) : name === "Roles" && c === "Forms" ? (
                      (o.Forms || []).filter((f) => f.Status !== "Inactive")
                        .length + " active"
                    ) : name === "Roles" && c === "Reports" ? (
                      (o.Reports || []).filter((f) => f.Status !== "Inactive")
                        .length + " active"
                    ) : name === "Roles" && c === "Users" ? (
                      data.Users.filter((u) => roleNames(u).includes(o.Name))
                        .length
                    ) : c === "Status" ? (
                      status(o.Status)
                    ) : (
                      o[c]
                    )}
                  </td>
                ))}
                <td>
                  {name === "Roles" && (o.locked || !can(name, "Edit")) ? (
                    <button onClick={() => edit(o)}>View</button>
                  ) : can(name, "Edit") &&
                    !(name === "Users" && o.Username === "mustafa") ? (
                    <button onClick={() => edit(o)}>Edit</button>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
            {!list.length && (
              <tr>
                <td colSpan={columns.length + 1} className="empty">
                  {busy && name === "Users"
                    ? "Loading users…"
                    : "No records"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {name === "Users" && (
        <Pager
          total={total}
          page={page}
          size={size}
          setPage={setPage}
          setSize={(n) => {
            setSize(n);
            setPage(1);
          }}
          label="users"
          sizes={userPageSizes}
        />
      )}
    </section>
  );
}
