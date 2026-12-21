import { BASE } from "./domain/usd.js";
import { Companies, CompanyForm } from "./features/Companies.jsx";
import Transfer from "./features/Transfer.jsx";
import { BeneficiaryForm } from "./features/Beneficiary.jsx";
import { TTPayment } from "./features/Payments.jsx";
import { pendingTT } from "./domain/tt.js";
import React, { useState, useEffect } from "react";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Repeat2,
  Send,
  ArrowRightLeft,
  ReceiptText,
  ListChecks,
  Landmark,
  Building2,
  ContactRound,
  BookOpen,
  Wallet,
  Users,
  ShieldCheck,
  CalendarDays,
  ChartNoAxesCombined,
  PanelLeft,
  ChevronRight,
  Search,
  Bell,
  Plus,
  ArrowRight,
  Check,
  LogOut,
  ChevronsUpDown,
  ClipboardList,
  ListOrdered,
  HandCoins,
} from "lucide-react";
import {
  rates,
  codes,
  kinds,
  dateKey,
  fmt,
  day,
  modules,
  transactionViews,
} from "./demo/data.js";
import { Logo, Letterhead } from "./documents/Letterhead.jsx";
import { brand } from "./documents/brand.js";
import Reports from "./features/Reports.jsx";
import { Modal, Field } from "./components/Form.jsx";
import { Volume, Rates } from "./features/Dashboard.jsx";
import {
  types,
  typeIcons,
  money,
  moduleFor,
  nextId,
} from "./features/transactionConfig.js";
import { Transactions } from "./features/Transactions.jsx";
import { ForexDesk } from "./features/ForexDesk.jsx";
import { Trade } from "./features/Trade.jsx";
import { RoleEditor, UserEditor } from "./features/Access.jsx";
import { ChartOfAccounts } from "./features/ChartOfAccounts.jsx";
import { ListsOfValues } from "./features/ListsOfValues.jsx";
import { RegisterForms } from "./features/RegisterForms.jsx";
import { permits, reportLabel, roleNames, prompt } from "./domain/access.js";
import { Editor, Directory } from "./features/Directory.jsx";
import { loadWorkspace, saveWorkspace } from "./services/workspace.js";
import { Login } from "./features/Login.jsx";
import {
  canSignIn,
  currentApiUser,
  currentSession,
  restoreSession,
  signOut,
} from "./services/auth.js";
import {
  createBank,
  createForm,
  createUser,
  getBank,
  getForm,
  getUser,
  loadMasters,
  updateBank,
  updateForm,
  updateUser,
} from "./services/deltaApi.js";
import { mergeBanks, mergeForms, mergeUsers } from "./services/mappers.js";

const icons = [
  LayoutDashboard,
  ArrowLeftRight,
  Repeat2,
  Send,
  ArrowRightLeft,
  ReceiptText,
  ListChecks,
  Landmark,
  Building2,
  ContactRound,
  BookOpen,
  Wallet,
  Users,
  ShieldCheck,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  ListOrdered,
  HandCoins,
];
const groups = {
  Workspace: [0, 1, 2, 3, 4, 5, 18, 6],
  Management: [7, 8, 9, 10, 11, 17, 15],
  Administration: [12, 13, 16, 14],
};
const links = {
  9: "#beneficiaries",
  7: "#banks",
  4: "#transfers",
  8: "#companies",
  3: "#payments",
  6: "#approvals",
  5: "#expenses",
  18: "#loan-receipts",
  15: "#reports",
};
function routeIndex() {
  if (location.hash.startsWith("#reports")) return 15;
  return Number(
    Object.keys(links).find((k) => links[k] === location.hash) || 0,
  );
}
export function App() {
  let [data, store] = useState(loadWorkspace),
    [view, viewSet] = useState(routeIndex),
    [modal, show] = useState(null),
    [query, search] = useState(""),
    [collapsed, collapse] = useState(false),
    [user, login] = useState(currentSession),
    [remote, setRemote] = useState(currentApiUser),
    [toast, tell] = useState(""),
    [mobile, menu] = useState(false);
  let current =
      (remote?.Username === user && canSignIn(remote) && remote) ||
      data.Users.find((u) => u.Username === user && canSignIn(u)),
    name = modules[view],
    pending = data.rows.filter((r) => pendingTT(r));
  let can = (m, a = "View") => permits(data, current, m, a);
  let allowedTypes = kinds.filter(
    (k, i) =>
      types[view]?.includes(i) &&
      can(moduleFor(k), "Create") &&
      can(moduleFor(k)),
  );
  let rows = data.rows.filter(
    (r) => can(moduleFor(r.type)) || (pendingTT(r) && can("Approvals")),
  );
  let close = () => {
    show(null);
    search("");
  };
  useEffect(() => {
    function route() {
      viewSet(routeIndex());
      close();
      menu(false);
    }
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  useEffect(() => {
    let live = true;
    restoreSession(data).then(async (profile) => {
      if (!live) return;
      if (profile) {
        setRemote(profile);
        login(profile.Username);
      }
      if (profile || currentSession()) {
        try {
          await syncMasters();
        } catch (err) {
          tell(err.message);
        }
      }
    });
    return () => {
      live = false;
    };
  }, []);
  function go(i) {
    if (routeIndex() || links[i])
      history.replaceState(
        null,
        "",
        links[i] || location.pathname + location.search,
      );
    viewSet(i);
    close();
    menu(false);
    window.scrollTo(0, 0);
  }
  function update(changes, message = "Changes saved", keepOpen = false) {
    let next = { ...data, ...changes };
    saveWorkspace(next);
    store(next);
    if (!keepOpen) close();
    tell(message);
  }
  async function syncMasters(source = data) {
    const masters = await loadMasters();
    const next = {
      ...source,
      Users: mergeUsers(source.Users, masters.Users),
      Banks: mergeBanks(source.Banks, masters.Banks),
      "Registered forms": mergeForms(
        source["Registered forms"],
        masters.forms,
      ),
    };
    saveWorkspace(next);
    store(next);
    return next;
  }
  async function openRecord(row) {
    if (row?.id) {
      try {
        if (name === "Banks") row = { ...row, ...(await getBank(row.id)) };
        if (name === "Users") {
          const remote = await getUser(row.id);
          row = {
            ...row,
            ...remote,
            Roles: remote.Roles?.length ? remote.Roles : row.Roles || [],
          };
        }
        if (name === "Registered forms")
          row = { ...row, ...(await getForm(row.id)) };
      } catch (err) {
        tell(err.message);
      }
    }
    show({ row });
  }
  async function saveMaster(record) {
    const sameRow = (row) =>
      row === modal.row || (modal.row?.id && row.id === modal.row.id);
    const editing = data[name]?.some(sameRow) || !!modal.row?.id;
    const remote = ["Users", "Banks", "Registered forms"].includes(name);
    const { Password, ...safe } = record;
    const list = data[name] || [];
    const nextList =
      editing && list.some(sameRow)
        ? list.map((o) => (sameRow(o) ? safe : o))
        : [safe, ...list];
    const savedMessage =
      name === "Users"
        ? "User " + record.Username + " saved"
        : name === "Banks"
          ? "Bank account saved"
          : name === "Registered forms"
            ? "Form saved"
            : "Changes saved";
    if (remote) {
      const userId = current?.id || current?.userId || 0;
      try {
        if (name === "Users") {
          const payload = { ...record, userId };
          if (modal.row?.id)
            await updateUser({ ...payload, id: modal.row.id }, data);
          else await createUser(payload, data);
        } else if (name === "Banks") {
          if (modal.row?.id)
            await updateBank({ ...record, id: modal.row.id }, userId);
          else await createBank(record, userId);
        } else if (modal.row?.id)
          await updateForm({ ...record, id: modal.row.id }, userId);
        else await createForm(record, userId);
      } catch (err) {
        // User edits keep the server message, including a uniqueness conflict.
        // Banks and forms can still keep a local copy when the server is down
        // or rejects an update. New creates must reach the API.
        const offline = err.status === 0 || err.status >= 500;
        const localEdit =
          editing &&
          (offline || (name !== "Users" && err.status === 409));
        if (!localEdit) throw err;
      }
    }
    const next = { ...data, [name]: nextList };
    saveWorkspace(next);
    store(next);
    if (remote) {
      try {
        await syncMasters(next);
      } catch (err) {
        tell(err.message);
      }
    }
    close();
    tell(savedMessage);
  }
  function create(type) {
    show({
      trade: {
        type,
        currency: "USD",
        target: "UGX",
        rate: rates.USD,
        date: dateKey(),
        fee: 0,
        bank: data.Banks.find((b) => b.Status === "Active")?.Name,
      },
    });
  }
  let start = () =>
    !transactionViews.includes(view)
      ? show({ row: {} })
      : allowedTypes.length === 1
        ? create(allowedTypes[0])
        : show("new");
  useEffect(() => {
    let t = setTimeout(() => tell(""), 2800);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    function key(e) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k" && user && !modal) {
        e.preventDefault();
        show("search");
      }
      if (e.key === "Escape") menu(false);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [user, modal]);
  // Land on the first screen the user's roles allow, e.g. when the dashboard is hidden.
  useEffect(() => {
    if (!current || can(modules[view])) return;
    const first = Object.values(groups)
      .flat()
      .find((i) => can(modules[i]));
    if (first !== undefined) go(first);
  }, [view, user, data]);
  if (!current)
    return (
      <Login
        data={data}
        onSignIn={async (signedIn) => {
          login(signedIn);
          const profile = currentApiUser();
          setRemote(profile);
          go(0);
          try {
            await syncMasters();
          } catch (err) {
            tell(err.message);
          }
        }}
      />
    );
  let profile = (
    <>
      <span className="avatar">
        {(current["First name"] || current.Username || "?")[0]}
        {(current["Last name"] || "")[0]}
      </span>
      <div>
        <b>
          {current["First name"]} {current["Last name"]}
        </b>
        <small title={roleNames(current).join(", ")}>
          {roleNames(current).join(", ")}
        </small>
      </div>
    </>
  );
  let open = (r) => show({ trade: r });
  const addBeneficiary = (v, keep = false) =>
    update(
      { Beneficiaries: [v, ...data.Beneficiaries] },
      "Beneficiary saved",
      keep,
    );
  const PaymentForm =
    modal?.trade?.type === "TT payment"
      ? TTPayment
      : ["Transfer", "Bank transfer"].includes(modal?.trade?.type) &&
          (!modal.trade.id || modal.trade.debit || modal.trade.debits)
        ? Transfer
        : Trade;
  return (
    <div
      className={
        "app " + (collapsed ? "collapsed " : "") + (mobile ? "mobile" : "")
      }
    >
      {mobile && <div className="shade" onClick={() => menu(false)} />}
      <nav>
        <Logo />
        <div className="navlist">
          {Object.entries(groups).map(([title, ids]) => (
            <React.Fragment key={title}>
              <h4>{title}</h4>
              {ids
                .filter((i) => can(modules[i]))
                .map((i) => {
                  let Icon = icons[i];
                  return (
                    <button
                      title={prompt(data, modules[i])}
                      key={i}
                      className={view === i ? "active" : ""}
                      onClick={() => go(i)}
                    >
                      <Icon />
                      <span>{prompt(data, modules[i])}</span>
                      {i === 6 && pending.length > 0 && (
                        <em>{pending.length}</em>
                      )}
                    </button>
                  );
                })}
            </React.Fragment>
          ))}
        </div>
        <button className="profile" onClick={() => show("profile")}>
          {profile}
          <ChevronsUpDown />
        </button>
      </nav>
      <main>
        <Letterhead printOnly />
        <div className="top">
          <img className="mobile-brand" src={brand.icon} alt={brand.name} />
          <button
            aria-label="Toggle navigation"
            onClick={() =>
              window.innerWidth <= 850 ? menu(!mobile) : collapse(!collapsed)
            }
          >
            <PanelLeft />
          </button>
          <span className="crumb">
            Workspace <ChevronRight />
          </span>
          <b>{prompt(data, name)}</b>
          <span className="demo">Demo · {BASE} base</span>
          <button className="search" onClick={() => show("search")}>
            <Search />
            <span>Search...</span>
            <kbd>⌘ K</kbd>
          </button>
          <button
            aria-label="Notifications"
            className="bell"
            onClick={() => show("notifications")}
          >
            <Bell />
            {pending.length > 0 && can("Approvals") && <i />}
          </button>
        </div>
        <div className="content">
          {view !== 15 && (
            <header
              className={
                "heading" + ([0, 4, 7].includes(view) ? " fast-heading" : "")
              }
            >
              <h1>{view === 2 ? "Forex Dealer Desk" : prompt(data, name)}</h1>
              <div className="flex">
                <span className="date">
                  <CalendarDays />
                  {day(dateKey())}
                </span>
                {view === 7 &&
                  can("Banks") &&
                  can("Transfers") &&
                  can("Transfers", "Create") && (
                    <button
                      className="outline"
                      onClick={() => create("Bank transfer")}
                    >
                      <ArrowRightLeft />
                      Interbank transfer
                    </button>
                  )}
                {view === 0 &&
                  can("Companies") &&
                  can("Companies", "Create") && (
                    <button
                      className="outline"
                      onClick={() => show({ company: true })}
                    >
                      <Building2 />
                      Create company account
                    </button>
                  )}
                {[0, 4].includes(view) && allowedTypes.includes("Transfer") && (
                  <button
                    className="primary"
                    onClick={() => create("Transfer")}
                  >
                    <ArrowRightLeft />
                    New transfer
                  </button>
                )}
                {view !== 2 &&
                  view !== 10 &&
                  view !== 14 &&
                  view !== 17 &&
                  view !== 6 &&
                  (transactionViews.includes(view)
                    ? allowedTypes.length > 0
                    : can(name, "Create")) && (
                    <button
                      className={[0, 4].includes(view) ? "outline" : "primary"}
                      onClick={start}
                    >
                      <Plus />
                      {view === 3
                        ? "New TT payment"
                        : view === 5
                          ? "New expense"
                          : view === 18
                            ? "New loan receipt"
                            : transactionViews.includes(view)
                              ? "New transaction"
                              : view === 7
                                ? "Add bank account"
                                : view === 8
                                  ? "Create company account"
                                  : view === 9
                                    ? "Add beneficiary"
                                    : view === 12
                                      ? "Add user"
                                      : view === 13
                                        ? "Add role"
                                        : view === 16
                                          ? "Register form or report"
                                          : "Add record"}
                    </button>
                  )}
              </div>
            </header>
          )}
          {!can(name) ? (
            <p>Select an available module from the sidebar.</p>
          ) : view === 15 ? (
            <Reports
              {...{ data, can, update, Modal, Field }}
              reportLabel={(title) => reportLabel(data, current, title)}
            />
          ) : view === 2 ? (
            <ForexDesk {...{ data, can, update, rows, open, go }} />
          ) : transactionViews.includes(view) ? (
            <>
              {view === 0 && (
                <div className="overview">
                  <Volume rows={rows} data={data} />
                  <Rates open={() => show("rates")} />
                </div>
              )}
              {(view === 3 || view === 6) && (
                <section className="tt-guide">
                  <div>
                    <b>01 · Client debit</b>
                    <small>
                      Authorise the customer quote and open TT clearing.
                    </small>
                  </div>
                  <div>
                    <b>02 · USD funding</b>
                    <small>
                      Select the bank and approve the final USD cost.
                    </small>
                  </div>
                </section>
              )}
              <Transactions
                key={view}
                view={view}
                rows={rows}
                open={open}
                go={go}
                exportable={can(name, "Print")}
              />
            </>
          ) : view === 10 ? (
            <ChartOfAccounts {...{ data, can, update }} />
          ) : view === 17 ? (
            <ListsOfValues {...{ data, can, update }} />
          ) : view === 16 ? (
            <RegisterForms {...{ data, can }} edit={openRecord} />
          ) : view === 8 ? (
            <Companies data={data} can={can} edit={(row) => show({ row })} />
          ) : (
            <>
              <Directory
                key={view}
                {...{ name, data, can, update }}
                edit={openRecord}
              />
              {view === 7 && can("Transfers") && (
                <div className="bank-history">
                  <h2>Interbank transfers</h2>
                  <Transactions
                    view={4}
                    rows={rows.filter((r) => r.type === "Bank transfer")}
                    open={open}
                    go={go}
                    exportable={can("Transfers", "Print")}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </main>
      {(modal?.company || (view === 8 && modal?.row)) && (
        <CompanyForm
          {...{ Modal, Field, data, close, update }}
          row={modal.row}
        />
      )}
      {modal?.trade && (
        <PaymentForm
          {...{ Modal, Field }}
          proposedId={modal.trade.id || nextId(data.rows)}
          actor={current.Username}
          add={(v) => addBeneficiary(v, true)}
          data={data}
          record={modal.trade}
          can={can}
          close={close}
          commit={(r) => {
            const id = r.id || nextId(data.rows);
            update(
              { rows: [{ ...r, id }, ...data.rows.filter((o) => o.id !== id)] },
              id +
                " · " +
                (r.status === "Pending" ? "Submitted for approval" : r.status),
            );
          }}
        />
      )}
      {modal?.row && name === "Beneficiaries" ? (
        <Modal
          wide
          title={modal.row.Name ? "Edit beneficiary" : "Add beneficiary"}
          close={close}
        >
          <BeneficiaryForm
            {...{ data, Field }}
            record={modal.row.Name ? modal.row : undefined}
            save={(v) =>
              modal.row.Name
                ? update(
                    {
                      Beneficiaries: data.Beneficiaries.map((b) =>
                        b === modal.row ? v : b,
                      ),
                    },
                    "Beneficiary updated",
                  )
                : addBeneficiary(v)
            }
          />
        </Modal>
      ) : (
        view !== 8 &&
        modal?.row &&
        (name === "Roles" || name === "Users" ? (
          React.createElement(name === "Roles" ? RoleEditor : UserEditor, {
            data,
            close,
            row: modal.row,
            readOnly: !!modal.row.locked || !can(name, "Edit"),
            save: (v) =>
              name === "Users"
                ? saveMaster(v)
                : update(
                    {
                      [name]: data[name].includes(modal.row)
                        ? data[name].map((o) => (o === modal.row ? v : o))
                        : [v, ...data[name]],
                    },
                    "Role " + v.Name + " saved",
                  ),
          })
        ) : (
          <Editor
            {...{ name, data, close }}
            row={modal.row}
            save={(v) => saveMaster(v)}
          />
        ))
      )}
      {typeof modal === "string" && (
        <Modal
          title={
            {
              new: "New transaction",
              rates: "Exchange rates",
              profile: "Demo workspace",
              notifications: "Notifications",
              search: "Search workspace",
            }[modal]
          }
          close={close}
        >
          {modal === "new" &&
            allowedTypes.map((k) => {
              let Icon = typeIcons[kinds.indexOf(k)];
              return (
                <button className="option" key={k} onClick={() => create(k)}>
                  <Icon />
                  {k}
                  <ChevronRight />
                </button>
              );
            })}
          {modal === "rates" && (
            <>
              <p>Sample rates · Units per USD</p>
              {codes.map((c) => (
                <div className="period" key={c}>
                  {c} per USD<b>{fmt(rates.USD / rates[c], 4)}</b>
                </div>
              ))}
            </>
          )}
          {modal === "profile" && (
            <>
              <div className="flex">{profile}</div>
              <p>
                Demo data is stored in this browser. No real payments are sent.
                Use fictional details only.
              </p>
              <button
                className="outline"
                onClick={async () => {
                  close();
                  await signOut();
                  setRemote(null);
                  login("");
                }}
              >
                <LogOut />
                Sign out
              </button>
            </>
          )}
          {modal === "notifications" &&
            (can("Approvals") && pending.length ? (
              pending.map((r) => (
                <button key={r.id} className="option" onClick={() => open(r)}>
                  {r.id} ·{" "}
                  {r.status === "Funding" ? "Bank funding" : "Client debit"}{" "}
                  <b>{money(r)}</b>
                </button>
              ))
            ) : (
              <p>No pending approvals</p>
            ))}
          {modal === "search" && (
            <>
              <input
                type="search"
                autoFocus
                placeholder="Find a page or transaction…"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {modules.map(
                (m, i) =>
                  can(m) &&
                  m.toLowerCase().includes(query.toLowerCase()) && (
                    <button className="option" key={m} onClick={() => go(i)}>
                      {m}
                      <ArrowRight />
                    </button>
                  ),
              )}
              {rows
                .filter((r) =>
                  Object.values(r)
                    .join(" ")
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )
                .slice(0, 8)
                .map((r) => (
                  <button className="option" key={r.id} onClick={() => open(r)}>
                    {r.id} · {r.type}
                    <b>{money(r)}</b>
                  </button>
                ))}
            </>
          )}
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check />
          {toast}
        </div>
      )}
    </div>
  );
}
