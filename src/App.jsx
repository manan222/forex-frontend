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
import { notifyError, notifySuccess } from "./components/notify.js";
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
import { CalendarList, CalendarForm } from "./features/Calendar.jsx";
import { RegisterForms } from "./features/RegisterForms.jsx";
import { permits, reportLabel, roleNames, prompt } from "./domain/access.js";
import {
  goPath,
  indexForFunction,
  indexForPath,
  isLoginPath,
  LOGIN_PATH,
  migrateLocation,
  pathFor,
} from "./routes.js";
import {
  CardSkeleton,
  PageSkeleton,
  Spinner,
} from "./components/Loaders.jsx";
import { Editor, Directory } from "./features/Directory.jsx";
import { loadWorkspace, saveWorkspace } from "./services/workspace.js";
import { Login } from "./features/Login.jsx";
import {
  canSignIn,
  currentApiUser,
  currentSession,
  dropApiSession,
  restoreSession,
  signOut,
  isApiSession,
} from "./services/auth.js";
import { AUTH_EXPIRED_EVENT } from "./services/api.js";
import {
  createForm,
  createUser,
  createdId,
  getBank,
  getRole,
  getUser,
  listForms,
  listUsers,
  listRoles,
  listTTPayments,
  listLookupHeaders,
  getLookup,
  getLookupByCode,
  ensureLookupSeeds,
  listJournals,
  getTTPayment,
  getFrontDesk,
  listFrontDesks,
  saveRole,
  saveTTPayment,
  saveFrontDesk,
  saveJournal,
  postedJournal,
  saveBank,
  listBanks,
  updateForm,
  updateUser,
  getCompany,
  getCompanyBeneficiary,
  listCompanies,
  saveCompany,
  saveBeneficiary,
  saveLookupList,
  listCalendars,
  getCalendar,
  saveCalendar,
  listChartAccounts,
  listChartByLevel,
  getChartAccount,
  saveChartAccount,
} from "./services/deltaApi.js";
import {
  mergeJournals,
  mergeRoles,
  mergeTTPayments,
  flattenLookups,
} from "./services/mappers.js";
import { journal } from "./domain/ledger.js";
import { markLookupRows } from "./domain/lists.js";
import { nextCode } from "./domain/chart.js";
import { newCalendarDraft, periodMap } from "./domain/calendar.js";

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
function routeIndex() {
  migrateLocation();
  return indexForPath();
}
function functionIndex(row = {}) {
  for (const value of [row.functionName, row.Form, row.description]) {
    const index = indexForFunction(value);
    if (index >= 0) return index;
  }
  return -1;
}
function roleMenus(user, data) {
  return (user?.Roles || [])
    .map((role) =>
      typeof role === "string"
        ? { Role: role, Status: "Active", Functions: [] }
        : role,
    )
    .filter((role) => role.Status !== "Revoked")
    .map((role) => {
      const local = (data.Roles || []).find(
        (item) =>
          (role.roleId && item.id === role.roleId) || item.Name === role.Role,
      );
      const functions = role.Functions?.length
        ? role.Functions
        : local?.Forms || [];
      const seen = new Set();
      const items = functions
        .filter((row) => {
          const rights = row.Rights?.length ? row.Rights : ["View"];
          return (
            row.Status !== "Inactive" &&
            rights.includes("View") &&
            functionIndex(row) >= 0
          );
        })
        .map((row) => {
          const index = functionIndex(row);
          return {
            index,
            label: row.functionName || row.Form || row.description,
            module: modules[index],
          };
        })
        .filter((item) => {
          if (seen.has(item.index)) return false;
          seen.add(item.index);
          return true;
        });
      return { name: role.Role, items };
    })
    .filter((role) => role.items.length);
}
export function App() {
  let [data, store] = useState(loadWorkspace),
    [view, viewSet] = useState(routeIndex),
    [modal, show] = useState(null),
    [query, search] = useState(""),
    [collapsed, collapse] = useState(false),
    [user, login] = useState(currentSession),
    [remote, setRemote] = useState(currentApiUser),
    [mobile, menu] = useState(false),
    [ready, setReady] = useState(false),
    [loading, setLoading] = useState(false),
    [opening, setOpening] = useState(false),
    [listedCompanies, setListedCompanies] = useState([]),
    [listedBanks, setListedBanks] = useState([]),
    [listedDesks, setListedDesks] = useState([]),
    [listedPayments, setListedPayments] = useState([]),
    [listedCalendars, setListedCalendars] = useState([]),
    [listedRoles, setListedRoles] = useState([]),
    [listedForms, setListedForms] = useState([]),
    [listedUsers, setListedUsers] = useState([]);
  let current =
      (remote?.Username &&
      user &&
      remote.Username.toLowerCase() === String(user).toLowerCase() &&
      remote) ||
      data.Users.find((u) => u.Username === user && canSignIn(u)),
    name = modules[view],
    pending = (isApiSession() ? listedPayments : data.rows).filter((r) =>
      pendingTT(r),
    );
  let can = (m, a = "View") => permits(data, current, m, a);
  let allowedTypes = kinds.filter(
    (k, i) =>
      types[view]?.includes(i) &&
      can(moduleFor(k), "Create") &&
      can(moduleFor(k)),
  );
  let sourceRows = data.rows;
  if (isApiSession()) {
    if (view === 3 || view === 6) sourceRows = listedPayments;
    else if (view === 0 || view === 1)
      sourceRows = [...listedDesks, ...listedPayments];
  }
  let rows = sourceRows.filter(
    (r) => can(moduleFor(r.type)) || (pendingTT(r) && can("Approvals")),
  );
  const listingBusy = isApiSession() && loading;
  const openingBusy = isApiSession() && (loading || opening);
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
    window.addEventListener("popstate", route);
    return () => window.removeEventListener("popstate", route);
  }, []);
  useEffect(() => {
    let live = true;
    restoreSession(data).then(async (profile) => {
      if (!live) return;
      if (profile) {
        setRemote(profile);
        login(profile.Username);
      }
      if (live) setReady(true);
    });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    function expired() {
      dropApiSession();
      setRemote(null);
      login("");
      history.replaceState(null, "", LOGIN_PATH);
      notifyError("Your session has expired. Sign in again.");
    }
    window.addEventListener(AUTH_EXPIRED_EVENT, expired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, expired);
  }, []);
  function go(i) {
    goPath(pathFor(i));
    viewSet(i);
    close();
    menu(false);
    window.scrollTo(0, 0);
  }
  function patchWorkspace(changes) {
    store((current) => {
      const next = {
        ...current,
        ...(typeof changes === "function" ? changes(current) : changes),
      };
      saveWorkspace(next);
      return next;
    });
  }
  useEffect(() => {
    if (!ready || !isApiSession()) return;
    const needCompanies = [3, 6, 8, 9, 15].includes(view);
    const companyParts = {
      currencies: view === 8 || view === 3 || view === 6,
      files: view === 8,
      beneficiaries: view === 9,
    };
    const needBanks = [2, 7, 15].includes(view);
    const needDesks = [0, 1, 2, 15].includes(view);
    const needPayments = [0, 1, 3, 6, 15].includes(view);
    const needJournals = view === 15;
    const needUsers = name === "Users";
    const needRoles = name === "Roles";
    const needForms = view === 16;
    const needLookups = view === 17;
    const needCalendarList = view === 14;
    const needCalendarPeriods = [2, 3, 6, 15].includes(view);
    const needCalendars = needCalendarList || needCalendarPeriods;
    const needChart = [2, 10, 15].includes(view);
    if (
      !needCompanies &&
      !needBanks &&
      !needDesks &&
      !needPayments &&
      !needJournals &&
      !needUsers &&
      !needRoles &&
      !needForms &&
      !needLookups &&
      !needCalendars &&
      !needChart
    ) {
      setLoading(false);
      return;
    }
    let live = true;
    setLoading(true);
    (async () => {
      try {
        const [companies, banks, users, roles, forms, lookups, calendars, chart] =
          await Promise.all([
            needCompanies
              ? listCompanies(companyParts)
              : Promise.resolve(null),
            needBanks ? listBanks() : Promise.resolve(null),
            needUsers ? listUsers() : Promise.resolve(null),
            needRoles && !needUsers ? listRoles() : Promise.resolve(null),
            needForms ? listForms() : Promise.resolve(null),
            needLookups
              ? listLookupHeaders()
                  .then((rows) =>
                    ensureLookupSeeds(
                      rows,
                      current?.id || current?.userId || 0,
                      false,
                    ),
                  )
                  .then(async (rows) => {
                    const preferred = [
                      "Account type",
                      "Bank type",
                      "Payment mode",
                      "Status",
                      "Country",
                      "City",
                      "Gender",
                      "gender",
                    ];
                    const first =
                      preferred
                        .map((code) =>
                          rows.find(
                            (row) =>
                              String(row.code || "").toLowerCase() ===
                              code.toLowerCase(),
                          ),
                        )
                        .find(Boolean) || rows[0];
                    if (!first?.id) return rows;
                    const detail = await getLookup(first.id);
                    return rows.map((row) =>
                      row.id === detail.id ? detail : row,
                    );
                  })
              : Promise.resolve(null),
            needCalendars
              ? listCalendars({ lines: needCalendarPeriods })
              : Promise.resolve(null),
            needChart
              ? Promise.all([
                  listChartAccounts(),
                  view === 10
                    ? listChartByLevel(1)
                    : Promise.resolve(null),
                ]).then(([rows, roots]) => {
                  if (!roots?.length) return rows;
                  const next = [...rows];
                  for (const row of roots) {
                    const index = next.findIndex(
                      (item) =>
                        (row.id && item.id === row.id) || item.Code === row.Code,
                    );
                    if (index >= 0) next[index] = { ...next[index], ...row };
                    else next.push(row);
                  }
                  return next;
                })
              : Promise.resolve(null),
          ]);
        if (!live) return;
        if (companies) {
          setListedCompanies(companies);
          patchWorkspace({
            Companies: companies,
            ...(companyParts.beneficiaries
              ? {
                  Beneficiaries: companies.flatMap((company) =>
                    (company.Beneficiaries || []).map((row) => ({
                      ...row,
                      Company: row.Company || company.Name,
                      companyId: company.id,
                    })),
                  ),
                }
              : {}),
          });
        }
        if (banks) {
          setListedBanks(banks);
          patchWorkspace({ Banks: banks });
        }
        const mapped = {
          ...data,
          Companies: companies || data.Companies,
          Banks: banks || data.Banks,
        };
        if (needPayments) {
          const payments = await listTTPayments(mapped);
          if (!live) return;
          setListedPayments(payments);
          patchWorkspace((current) => ({
            rows: mergeTTPayments(
              isApiSession()
                ? current.rows.filter((row) => row.type !== "TT payment" || row.apiId)
                : current.rows,
              payments,
              {
                ...current,
                ...mapped,
              },
            ),
          }));
        }
        if (needDesks) {
          const desks = await listFrontDesks(mapped);
          if (!live) return;
          setListedDesks(desks);
          patchWorkspace((current) => ({
            rows: [
              ...desks,
              ...current.rows.filter(
                (row) =>
                  row.type !== "Forex buy" && row.type !== "Forex sell",
              ),
            ],
          }));
        }
        if (needJournals) {
          const journals = await listJournals(mapped);
          if (!live) return;
          patchWorkspace((current) => ({
            journals: mergeJournals(current.journals, journals),
          }));
        }
        if (users) setListedUsers(users);
        if (roles) setListedRoles(roles);
        if (forms) setListedForms(forms);
        if (users || roles || forms) {
          patchWorkspace((current) => ({
            ...(users ? { Users: users } : {}),
            ...(roles ? { Roles: roles } : {}),
            ...(forms ? { "Registered forms": forms } : {}),
          }));
        }
        if (lookups) {
          patchWorkspace({
            Lookups: lookups,
            "Lists of values": markLookupRows(flattenLookups(lookups)),
          });
        }
        if (calendars) {
          setListedCalendars(calendars);
          patchWorkspace({
            Calendars: calendars,
            ...(needCalendarPeriods ? { Calendar: periodMap(calendars) } : {}),
          });
        }
        if (chart) patchWorkspace({ "Chart of accounts": chart });
      } catch (err) {
        if (!live) return;
        if (needCompanies) setListedCompanies([]);
        if (needBanks) setListedBanks([]);
        if (needDesks) setListedDesks([]);
        if (needPayments) setListedPayments([]);
        if (needCalendars) setListedCalendars([]);
        if (needRoles) setListedRoles([]);
        if (needForms) setListedForms([]);
        if (needUsers) setListedUsers([]);
        notifyError(err.message);
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
  }, [ready, view, user]);
  useEffect(() => {
    if (!ready || !isApiSession()) return;
    if (modal?.trade?.type !== "Bank transfer") return;
    if (listedBanks.length) return;
    let live = true;
    listBanks()
      .then((banks) => {
        if (!live) return;
        setListedBanks(banks);
        patchWorkspace({ Banks: banks });
      })
      .catch((err) => notifyError(err.message));
    return () => {
      live = false;
    };
  }, [ready, modal?.trade?.type]);
  async function loadChartCatalog() {
    const chart = await listChartAccounts();
    patchWorkspace({ "Chart of accounts": chart });
    return chart;
  }
  async function loadTradeCatalogs(type) {
    const tt = type === "TT payment";
    const transfer = type === "Transfer";
    const needCompanies = tt || transfer;
    const [companies, banks, lookups, calendars, chart] = await Promise.all([
      needCompanies
        ? listCompanies({
            currencies: true,
            files: false,
            beneficiaries: true,
          })
        : Promise.resolve(null),
      listBanks(),
      tt ? getLookupByCode("Payment mode") : Promise.resolve(null),
      listCalendars({ lines: true }),
      listChartAccounts(),
    ]);
    const beneficiaries = companies
      ? companies.flatMap((company) =>
          (company.Beneficiaries || []).map((row) => ({
            ...row,
            Company: row.Company || company.Name,
            companyId: company.id,
          })),
        )
      : data.Beneficiaries;
    if (companies) setListedCompanies(companies);
    setListedBanks(banks);
    setListedCalendars(calendars);
    patchWorkspace((current) => {
      const headers = [...(current.Lookups || [])];
      if (lookups) {
        const index = headers.findIndex(
          (row) =>
            String(row.code || "").toLowerCase() ===
            String(lookups.code || "").toLowerCase(),
        );
        if (index >= 0) headers[index] = lookups;
        else headers.push(lookups);
      }
      return {
        ...(companies
          ? { Companies: companies, Beneficiaries: beneficiaries }
          : {}),
        Banks: banks,
        Calendars: calendars,
        Calendar: { ...current.Calendar, ...periodMap(calendars) },
        "Chart of accounts": chart,
        ...(lookups
          ? {
              Lookups: headers,
              "Lists of values": markLookupRows(flattenLookups(headers)),
            }
          : {}),
      };
    });
    return {
      Companies: companies || data.Companies,
      Beneficiaries: beneficiaries,
      Banks: banks,
      Calendars: calendars,
      "Chart of accounts": chart,
    };
  }
  async function loadLookupCodes(codes) {
    const lookups = await Promise.all(codes.map((code) => getLookupByCode(code)));
    patchWorkspace((current) => {
      const headers = [...(current.Lookups || [])];
      for (const lookup of lookups) {
        const index = headers.findIndex(
          (row) =>
            String(row.code || "").toLowerCase() ===
            String(lookup.code || "").toLowerCase(),
        );
        if (index >= 0) headers[index] = lookup;
        else headers.push(lookup);
      }
      return {
        Lookups: headers,
        "Lists of values": markLookupRows(flattenLookups(headers)),
      };
    });
  }
  async function openLookupList(name) {
    if (!isApiSession() || !name) return;
    const header = (data.Lookups || []).find(
      (row) => String(row.code || "").toLowerCase() === name.toLowerCase(),
    );
    if (header?.detailed && (header.lines || []).length) return;
    const remote = header?.id
      ? await getLookup(header.id)
      : await getLookupByCode(name);
    patchWorkspace((current) => {
      const headers = [...(current.Lookups || [])];
      const index = headers.findIndex(
        (row) =>
          String(row.code || "").toLowerCase() ===
          String(remote.code || name).toLowerCase(),
      );
      if (index >= 0) headers[index] = remote;
      else headers.push(remote);
      return {
        Lookups: headers,
        "Lists of values": markLookupRows(flattenLookups(headers)),
      };
    });
  }
  async function loadBankLookups() {
    await loadLookupCodes(["Bank type", "Status"]);
  }
  async function loadCompanyLookups() {
    await loadLookupCodes(["Account type", "Country"]);
  }
  function update(changes, message = "Changes saved", keepOpen = false) {
    let next = { ...data, ...changes };
    saveWorkspace(next);
    store(next);
    if (!keepOpen) close();
    notifySuccess(message);
  }
  async function openRecord(row) {
    if (isApiSession() && name === "Opening balances") {
      setOpening(true);
      try {
        await loadChartCatalog();
      } catch (err) {
        notifyError(err.message);
      } finally {
        setOpening(false);
      }
    }
    if (row?.id && isApiSession()) {
      setOpening(true);
      try {
        if (name === "Banks") {
          const [remote] = await Promise.all([
            getBank(row.id),
            loadBankLookups(),
          ]);
          row = {
            ...row,
            ...remote,
            "Opening date": remote["Opening date"] || row["Opening date"],
            "Opening balance":
              remote["Opening balance"] ?? row["Opening balance"],
            usdRate: remote.usdRate ?? row.usdRate,
          };
        }
        if (name === "Users") {
          const [remote, roles] = await Promise.all([
            getUser(row.id),
            listRoles(),
            loadLookupCodes(["Status"]),
          ]);
          patchWorkspace({
            Roles: mergeRoles(data.Roles, roles),
          });
          const assigned = (remote.Roles?.length ? remote.Roles : row.Roles || []).map(
            (role) => {
              const match = roles.find(
                (item) =>
                  (role.roleId && item.id === role.roleId) ||
                  (role.Role && item.Name === role.Role),
              );
              return {
                ...role,
                Role: match?.Name || role.Role,
                application: role.application || match?.Application || "",
                roleId: role.roleId || match?.id,
              };
            },
          );
          row = {
            ...row,
            ...remote,
            id: remote.id || row.id,
            Username: remote.Username || row.Username,
            Roles: assigned,
          };
        }
        if (name === "Registered forms") {
          await loadLookupCodes(["Status"]);
        }
        if (name === "Roles") {
          const [remote, forms] = await Promise.all([
            getRole(row.id),
            listForms(),
          ]);
          patchWorkspace({
            "Registered forms": forms,
          });
          row = {
            ...remote,
            id: remote.id || row.id,
            locked: row.locked,
          };
        }
      } catch (err) {
        notifyError(err.message);
      } finally {
        setOpening(false);
      }
    }
    show({ row });
  }
  async function editBeneficiary(row) {
    if (row?.id && isApiSession()) {
      setOpening(true);
      try {
        const remote = await getCompanyBeneficiary(row.id, row.Company);
        row = {
          ...row,
          ...remote,
          id: remote.id || row.id,
          Company: row.Company || remote.Company,
          companyId: remote.companyId || row.companyId,
        };
      } catch (err) {
        notifyError(err.message);
      } finally {
        setOpening(false);
      }
    }
    show({ row });
  }
  async function editCalendar(row) {
    if (row?.id && isApiSession()) {
      setOpening(true);
      try {
        row = await getCalendar(row.id);
      } catch (err) {
        notifyError(err.message);
      } finally {
        setOpening(false);
      }
    } else if (row && !(row.lines || []).length) {
      row = {
        ...newCalendarDraft(row.FiscalYear),
        ...row,
        lines: row.lines || newCalendarDraft(row.FiscalYear).lines,
      };
    }
    show({ row });
  }
  function mergeChartRows(rows) {
    patchWorkspace((current) => {
      const next = [...(current["Chart of accounts"] || [])];
      for (const row of rows) {
        const index = next.findIndex(
          (item) =>
            (row.id && item.id === row.id) || item.Code === row.Code,
        );
        if (index >= 0) next[index] = { ...next[index], ...row };
        else next.push(row);
      }
      return { "Chart of accounts": next };
    });
  }
  async function loadChartChildren(parent) {
    if (!isApiSession() || !parent) return;
    try {
      const rows = await listChartByLevel(parent.Level + 1, parent);
      mergeChartRows(rows);
    } catch (err) {
      notifyError(err.message);
    }
  }
  async function loadChartAccount(row) {
    if (!isApiSession() || !row?.id) return row;
    return getChartAccount(row.id);
  }
  async function saveChartRecord(edit, parent) {
    if (!isApiSession()) return "";
    const userId = current?.id || current?.userId || 0;
    if (edit.id || edit.Code) {
      const saved = await saveChartAccount(
        {
          ...edit,
          Name: edit.Name,
          Status: edit.Status,
        },
        userId,
      );
      mergeChartRows([saved]);
      notifySuccess(edit.Code + " · " + edit.Name + " updated");
      return "";
    }
    const Code = nextCode(data, parent);
    if (!Code) return "This level is full under " + parent.Name + ".";
    const saved = await saveChartAccount(
      {
        Code,
        Name: edit.Name,
        Nature: parent.Nature,
        Parent: parent.Code,
        Level: parent.Level + 1,
        Status: edit.Status || "Active",
      },
      userId,
    );
    mergeChartRows([saved.Code ? saved : { ...saved, Code }]);
    notifySuccess((saved.Code || Code) + " · " + edit.Name + " added");
    return "";
  }
  async function saveCalendarRecord(record) {
    const userId = current?.id || current?.userId || 0;
    const saved = isApiSession()
      ? await saveCalendar(record, userId)
      : {
          ...record,
          id: record.id || Date.now(),
          Code:
            record.Code ||
            "CC-C" + String((data.Calendars || []).length + 1).padStart(2, "0"),
        };
    const source = isApiSession() ? listedCalendars : data.Calendars || [];
    const next = record.id
      ? source.map((row) => (row.id === saved.id ? { ...row, ...saved } : row))
      : [saved, ...source.filter((row) => row.id !== saved.id)];
    setListedCalendars(next);
    update(
      {
        Calendars: next,
        Calendar: { ...data.Calendar, ...periodMap(next) },
      },
      record.id ? "Calendar updated" : "Calendar saved",
    );
  }
  async function saveMaster(record) {
    const sameRow = (row) =>
      row === modal.row || (modal.row?.id && row.id === modal.row.id);
    const source =
      name === "Banks"
        ? isApiSession()
          ? listedBanks
          : data.Banks
        : name === "Registered forms" && isApiSession()
          ? listedForms
          : name === "Users" && isApiSession()
            ? listedUsers
            : data[name] || [];
    const editing = source.some(sameRow) || !!modal.row?.id;
    const remote =
      isApiSession() &&
      ["Users", "Banks", "Registered forms"].includes(name);
    const { Password, ...safe } = record;
    const list = source;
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
          else {
            const created = await createUser(payload, data);
            safe.id =
              createdId(created) ||
              (await listUsers()).find(
                (row) =>
                  row.Username?.toLowerCase() ===
                  record.Username.toLowerCase(),
              )?.id;
          }
        } else if (name === "Banks") {
          Object.assign(
            safe,
            await saveBank(
              { ...record, id: modal.row?.id || record.id },
              userId,
            ),
          );
          setListedBanks((current) => {
            const next = editing
              ? current.map((row) =>
                  row.id === safe.id ? { ...row, ...safe } : row,
                )
              : [safe, ...current.filter((row) => row.id !== safe.id)];
            patchWorkspace({ Banks: next });
            return next;
          });
          close();
          notifySuccess(savedMessage);
          return;
        } else if (modal.row?.id)
          await updateForm({ ...record, id: modal.row.id }, userId);
        else {
          const created = await createForm(record, userId);
          safe.id =
            createdId(created) ||
            (await listForms()).find(
              (row) => row.Type === record.Type && row.Name === record.Name,
            )?.id;
        }
      } catch (err) {
        // User and bank saves keep the server message. Form edits can still
        // keep a local copy when the server is down. New creates must reach the API.
        const offline = err.status === 0 || err.status >= 500;
        const localEdit = editing && name === "Registered forms" && offline;
        if (!localEdit) throw err;
      }
    }
    const nextList =
      editing && list.some(sameRow)
        ? list.map((o) => (sameRow(o) ? safe : o))
        : [safe, ...list];
    if (name === "Registered forms" && isApiSession()) setListedForms(nextList);
    if (name === "Users" && isApiSession()) setListedUsers(nextList);
    const next = { ...data, [name]: nextList };
    saveWorkspace(next);
    store(next);
    close();
    notifySuccess(savedMessage);
  }
  async function saveRoleMaster(record) {
    const userId = current?.id || current?.userId || 0;
    const keepRemoved = (current = [], previous = [], key) => [
      ...current,
      ...previous
        .filter(
          (row) =>
            row.id &&
            !current.some(
              (item) => item.id === row.id || item[key] === row[key],
            ),
        )
        .map((row) => ({ ...row, Status: "Inactive" })),
    ];
    const saved = isApiSession()
      ? await saveRole(
          {
            ...record,
            id: modal.row?.id || record.id,
            Forms: keepRemoved(record.Forms, modal.row?.Forms, "Form"),
            Reports: keepRemoved(record.Reports, modal.row?.Reports, "Report"),
          },
          data,
          userId,
        )
      : { ...record, id: modal.row?.id || record.id };
    const sameRow = (row) =>
      row === modal.row ||
      (saved.id && row.id === saved.id) ||
      row.Name === record.Name;
    const source = isApiSession() ? listedRoles : data.Roles;
    const nextList = source.some(sameRow)
      ? source.map((row) => (sameRow(row) ? { ...row, ...saved } : row))
      : [saved, ...source];
    if (isApiSession()) setListedRoles(nextList);
    const next = { ...data, Roles: nextList };
    saveWorkspace(next);
    store(next);
    close();
    notifySuccess("Role " + record.Name + " saved");
  }
  async function create(type) {
    let banks = isApiSession() ? listedBanks : data.Banks;
    if (isApiSession()) {
      try {
        banks = (await loadTradeCatalogs(type)).Banks;
      } catch (err) {
        notifyError(err.message);
        return;
      }
    }
    show({
      trade: {
        type,
        currency: "USD",
        target: "UGX",
        rate: rates.USD,
        date: dateKey(),
        fee: 0,
        bank: (isApiSession() ? banks : data.Banks).find(
          (b) => b.Status === "Active",
        )?.Name,
      },
    });
  }
  let start = async () => {
    if (isApiSession() && view === 7) {
      try {
        await loadBankLookups();
      } catch (err) {
        notifyError(err.message);
        return;
      }
    }
    if (isApiSession() && view === 11) {
      try {
        await loadChartCatalog();
      } catch (err) {
        notifyError(err.message);
        return;
      }
    }
    if (isApiSession() && view === 8) {
      try {
        await loadCompanyLookups();
      } catch (err) {
        notifyError(err.message);
        return;
      }
    }
    if (isApiSession() && (view === 12 || view === 13 || view === 16)) {
      try {
        if (view === 13) {
          const forms = await listForms();
          patchWorkspace({
            "Registered forms": forms,
          });
        } else if (view === 12) {
          const [roles] = await Promise.all([
            listRoles(),
            loadLookupCodes(["Status"]),
          ]);
          patchWorkspace({
            Roles: mergeRoles(data.Roles, roles),
          });
        } else {
          await loadLookupCodes(["Status"]);
        }
      } catch (err) {
        notifyError(err.message);
        return;
      }
    }
    if (view === 14) show({ row: newCalendarDraft() });
    else if (!transactionViews.includes(view)) show({ row: {} });
    else if (allowedTypes.length === 1) create(allowedTypes[0]);
    else show("new");
  };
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
  const menus = roleMenus(current, data);
  useEffect(() => {
    if (!ready) return;
    if (!current) {
      if (location.pathname !== LOGIN_PATH)
        history.replaceState(null, "", LOGIN_PATH);
      return;
    }
    if (isLoginPath()) {
      const first = can("Dashboard")
        ? 0
        : (menus.flatMap((role) => role.items)[0]?.index ?? 0);
      go(first);
      return;
    }
    if (!can(modules[view])) {
      const first = menus.flatMap((role) => role.items)[0]?.index;
      if (first !== undefined) go(first);
    }
  }, [ready, current, view, user, data]);
  if (!ready) return <PageSkeleton />;
  if (!current)
    return (
      <Login
        data={data}
        onSignIn={async (signedIn) => {
          login(signedIn);
          const profile = currentApiUser();
          setRemote(profile);
          go(0);
          notifySuccess("Signed in");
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
  let open = async (r) => {
    const fetching =
      ((r?.type === "Forex buy" || r?.type === "Forex sell") && r.apiId) ||
      (r?.type === "TT payment" && r.apiId) ||
      (isApiSession() && r);
    if (fetching) setOpening(true);
    let mapped = data;
    if (isApiSession() && r) {
      try {
        mapped = { ...data, ...(await loadTradeCatalogs(r.type)) };
      } catch (err) {
        notifyError(err.message);
      }
    }
    if (
      isApiSession() &&
      (r?.type === "Forex buy" || r?.type === "Forex sell") &&
      r.apiId
    ) {
      try {
        const remote = await getFrontDesk(r.apiId, {
          ...mapped,
          Banks: mapped.Banks || listedBanks,
        });
        r = {
          ...r,
          ...remote,
          id: r.id,
          bank: r.bank || remote.bank,
          usdRate: r.usdRate ?? remote.usdRate,
        };
      } catch (err) {
        notifyError(err.message);
      }
    }
    if (isApiSession() && r?.type === "TT payment") {
      try {
        if (r.apiId) {
          const remote = await getTTPayment(r.apiId, mapped);
          r = {
            ...r,
            ...remote,
            id: r.id,
            target: r.target,
            sender: r.sender,
            internalRate: r.internalRate,
            company: r.company || remote.company,
            beneficiary: r.beneficiary || remote.beneficiary,
            destination: r.destination || remote.destination,
            countryCode: r.countryCode || remote.countryCode,
            recipientCountry: r.recipientCountry || remote.recipientCountry,
            recipientBank: r.recipientBank || remote.recipientBank,
            swift: r.swift || remote.swift,
            accountEnd: r.accountEnd || remote.accountEnd,
            firstBy: r.firstBy || remote.firstBy,
            firstOn: r.firstOn || remote.firstOn,
            approvedBy: r.approvedBy || remote.approvedBy,
          };
        }
      } catch (err) {
        notifyError(err.message);
      }
    }
    if (fetching) setOpening(false);
    show({ trade: r });
  };
  const addBeneficiary = async (v, keep = false) => {
    const userId = current?.id || current?.userId || 0;
    const saved = isApiSession() ? await saveBeneficiary(v, data, userId) : v;
    update(
      { Beneficiaries: [saved, ...data.Beneficiaries] },
      "Beneficiary saved",
      keep,
    );
    return saved;
  };
  const saveCompanyRecord = async (company, editing) => {
    const userId = current?.id || current?.userId || 0;
    const id = company.id || company.companyId || 0;
    if (!isApiSession()) {
      update(
        {
          Companies: editing
            ? data.Companies.map((row) =>
                row.id === id || row.Name === company.Name ? company : row,
              )
            : [company, ...data.Companies],
        },
        editing ? "Account updated" : "Account created",
      );
      return;
    }
    const saved = await saveCompany({ ...company, id }, data, userId);
    const companies = editing
      ? listedCompanies.map((row) =>
          row.id === saved.id || row.Name === saved.Name ? saved : row,
        )
      : [saved, ...listedCompanies.filter((row) => row.id !== saved.id)];
    setListedCompanies(companies);
    update(
      { Companies: companies },
      editing
        ? "Account updated"
        : saved.Currencies?.length === 1
          ? "Account created"
          : (saved.Currencies?.length || 0) + " currency accounts created",
    );
  };
  const saveLookupRecord = async (next, message, list) => {
    const userId = current?.id || current?.userId || 0;
    let rows = next;
    let headers = data.Lookups || [];
    if (isApiSession() && list) {
      const saved = await saveLookupList(
        list,
        next.filter(
          (row) => row.List?.toLowerCase() === list.toLowerCase(),
        ),
        data,
        userId,
      );
      rows = [
        ...next.filter(
          (row) => row.List?.toLowerCase() !== list.toLowerCase(),
        ),
        ...saved.rows,
      ];
      headers = [
        saved.header,
        ...headers.filter(
          (row) => row.code?.toLowerCase() !== list.toLowerCase(),
        ),
      ];
    }
    update(
      { "Lists of values": markLookupRows(rows), Lookups: headers },
      message,
      true,
    );
  };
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
          {loading && !menus.length ? (
            <div className="boot-nav" aria-hidden="true">
              <span className="skeleton" />
              <span className="skeleton short" />
              <span className="skeleton" />
            </div>
          ) : (
            menus.map((role) => (
              <React.Fragment key={role.name}>
                <h4>{role.name}</h4>
                {role.items.map((item) => {
                  let Icon = icons[item.index];
                  return (
                    <button
                      title={item.label}
                      key={role.name + item.index}
                      className={view === item.index ? "active" : ""}
                      onClick={() => go(item.index)}
                    >
                      <Icon />
                      <span>{item.label}</span>
                      {item.index === 6 && pending.length > 0 && (
                        <em>{pending.length}</em>
                      )}
                    </button>
                  );
                })}
              </React.Fragment>
            ))
          )}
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
          {opening && (
            <div className="page-busy">
              <Spinner label="Loading record" />
            </div>
          )}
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
                      onClick={async () => {
                        if (isApiSession()) {
                          try {
                            await loadCompanyLookups();
                          } catch (err) {
                            notifyError(err.message);
                            return;
                          }
                        }
                        show({ company: true });
                      }}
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
                                          : view === 14
                                            ? "Add calendar"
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
              userId={current?.id || current?.userId || 0}
              reportLabel={(title) => reportLabel(data, current, title)}
              busy={false}
              prepareVoucher={async () => {
                if (!isApiSession()) return;
                setOpening(true);
                try {
                  const companies = await listCompanies({
                    currencies: true,
                    files: false,
                    beneficiaries: false,
                  });
                  setListedCompanies(companies);
                  patchWorkspace({ Companies: companies });
                } catch (err) {
                  notifyError(err.message);
                  throw err;
                } finally {
                  setOpening(false);
                }
              }}
            />
          ) : view === 2 ? (
            <ForexDesk
              {...{ can, update, open, go }}
              data={{
                ...data,
                Banks: isApiSession() ? listedBanks : data.Banks,
              }}
              rows={isApiSession() ? listedDesks : data.rows.filter(
                (row) => row.type === "Forex buy" || row.type === "Forex sell",
              )}
              userId={current?.id || current?.userId || 0}
              busy={listingBusy}
              refresh={async (saved) => {
                const current = isApiSession()
                  ? listedDesks
                  : data.rows.filter(
                      (row) =>
                        row.type === "Forex buy" || row.type === "Forex sell",
                    );
                const desks = saved
                  ? [
                      saved,
                      ...current.filter(
                        (row) =>
                          row.id !== saved.id &&
                          (!saved.apiId || row.apiId !== saved.apiId),
                      ),
                    ]
                  : current;
                if (isApiSession()) setListedDesks(desks);
                return desks;
              }}
            />
          ) : transactionViews.includes(view) ? (
            <>
              {view === 0 &&
                (loading ? (
                  <CardSkeleton />
                ) : (
                  <div className="overview">
                    <Volume rows={rows} data={data} />
                    <Rates open={() => show("rates")} />
                  </div>
                ))}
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
                data={data}
                open={open}
                go={go}
                exportable={can(name, "Print")}
                busy={[4, 5, 18].includes(view) ? false : listingBusy}
              />
            </>
          ) : view === 10 ? (
            <ChartOfAccounts
              {...{ data, can, update }}
              busy={listingBusy}
              save={isApiSession() ? saveChartRecord : undefined}
              loadAccount={isApiSession() ? loadChartAccount : undefined}
              loadChildren={isApiSession() ? loadChartChildren : undefined}
            />
          ) : view === 17 ? (
            <ListsOfValues
              {...{ data, can, update }}
              save={saveLookupRecord}
              openList={openLookupList}
              busy={listingBusy}
            />
          ) : view === 16 ? (
            <RegisterForms
              data={
                isApiSession()
                  ? { ...data, "Registered forms": listedForms }
                  : data
              }
              can={can}
              edit={openRecord}
              busy={listingBusy}
            />
          ) : view === 14 ? (
            <CalendarList
              rows={
                isApiSession() ? listedCalendars : data.Calendars || []
              }
              can={can}
              edit={editCalendar}
              busy={openingBusy}
            />
          ) : view === 8 ? (
            <Companies
              data={{
                ...data,
                Companies: isApiSession() ? listedCompanies : data.Companies,
              }}
              can={can}
              edit={async (row) => {
                if (row?.id) {
                  setOpening(true);
                  try {
                    const [remote] = await Promise.all([
                      getCompany(row.id, {
                        currencies: true,
                        files: true,
                        beneficiaries: false,
                      }),
                      isApiSession() ? loadCompanyLookups() : Promise.resolve(),
                    ]);
                    row = {
                      ...row,
                      ...remote,
                      id: remote.id || row.id,
                      companyId: remote.companyId || row.companyId || row.id,
                      Name: remote.Name || row.Name,
                      Code: remote.Code || row.Code,
                      Customer: remote.Customer || row.Customer,
                      Mobile: remote.Mobile || row.Mobile,
                      Address: remote.Address || row.Address,
                      Country: remote.Country || row.Country,
                      Email: remote.Email || row.Email,
                      Type: remote.Type || row.Type,
                      Currencies: remote.Currencies?.length
                        ? remote.Currencies
                        : row.Currencies || [],
                      files: remote.files?.length
                        ? remote.files
                        : row.files || [],
                      attachment:
                        remote.attachment ||
                        remote.files?.[0] ||
                        row.attachment ||
                        row.files?.[0] ||
                        null,
                    };
                  } catch (err) {
                    notifyError(err.message);
                  } finally {
                    setOpening(false);
                  }
                }
                show({ row });
              }}
              busy={openingBusy}
            />
          ) : (
            <>
              <Directory
                key={view}
                {...{ name, can, update }}
                data={
                  view === 7
                    ? {
                        ...data,
                        Banks: isApiSession() ? listedBanks : data.Banks,
                      }
                    : name === "Roles" && isApiSession()
                      ? { ...data, Roles: listedRoles, Users: [] }
                    : name === "Users" && isApiSession()
                      ? { ...data, Users: listedUsers }
                      : data
                }
                edit={view === 9 ? editBeneficiary : openRecord}
                busy={view === 11 ? false : listingBusy}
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
                    busy={false}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </main>
      {(modal?.company || (view === 8 && modal?.row)) && (
        <CompanyForm
          {...{ Modal, Field, close, update }}
          data={
            view === 8
              ? {
                  ...data,
                  Companies: isApiSession() ? listedCompanies : data.Companies,
                }
              : data
          }
          row={modal.row}
          save={saveCompanyRecord}
        />
      )}
      {modal?.trade && (
        <PaymentForm
          {...{ Modal, Field }}
          proposedId={modal.trade.id || nextId(data.rows)}
          actor={current.Username}
          add={(v) => addBeneficiary(v, true)}
          data={
            modal.trade.type === "TT payment"
              ? {
                  ...data,
                  Companies: isApiSession()
                    ? listedCompanies.length
                      ? listedCompanies
                      : data.Companies
                    : data.Companies,
                  Banks: isApiSession() ? listedBanks : data.Banks,
                }
              : modal.trade.type === "Bank transfer" ||
                  modal.trade.type === "Forex buy" ||
                  modal.trade.type === "Forex sell"
                ? {
                    ...data,
                    Banks: isApiSession() ? listedBanks : data.Banks,
                  }
                : data
          }
          record={modal.trade}
          can={can}
          close={close}
          commit={async (r) => {
            const id = r.id || nextId(data.rows);
            const userId = current?.id || current?.userId || 0;
            let saved =
              isApiSession() && r.type === "TT payment"
                ? await saveTTPayment({ ...r, id }, data)
                : isApiSession() &&
                    (r.type === "Forex buy" || r.type === "Forex sell")
                  ? await saveFrontDesk({ ...r, id }, data)
                  : { ...r, id };
            let nextRows = [
              saved,
              ...data.rows.filter(
                (o) =>
                  o.id !== saved.id &&
                  (!saved.apiId || o.apiId !== saved.apiId),
              ),
            ];
            if (r.type === "Forex buy" || r.type === "Forex sell") {
              const desks = [
                saved,
                ...listedDesks.filter(
                  (row) =>
                    row.id !== saved.id &&
                    (!saved.apiId || row.apiId !== saved.apiId),
                ),
              ];
              setListedDesks(desks);
              nextRows = [
                ...desks,
                ...data.rows.filter(
                  (row) =>
                    row.type !== "Forex buy" && row.type !== "Forex sell",
                ),
              ];
            }
            if (isApiSession() && saved.type === "TT payment") {
              setListedPayments([
                saved,
                ...listedPayments.filter(
                  (row) =>
                    row.id !== saved.id &&
                    (!saved.apiId || row.apiId !== saved.apiId),
                ),
              ]);
            }
            if (
              isApiSession() &&
              ["Posted", "Approved", "Funding"].includes(saved.status)
            ) {
              const lines = journal({ ...data, rows: nextRows }).filter(
                (line) => line.id === saved.id,
              );
              if (lines.length) {
                const posted = await saveJournal(
                  postedJournal(saved, lines),
                  data,
                  userId,
                );
                saved = { ...saved, journalId: posted.apiId };
                nextRows[0] = saved;
              }
            }
            update(
              {
                rows: nextRows,
                journals: saved.journalId
                  ? [
                      {
                        apiId: saved.journalId,
                        id: saved.id,
                        date: saved.date,
                        type: saved.type,
                        note: saved.note,
                        status: saved.status,
                      },
                      ...(data.journals || []).filter(
                        (row) => row.apiId !== saved.journalId,
                      ),
                    ]
                  : data.journals,
              },
              saved.id +
                " · " +
                (saved.status === "Pending"
                  ? "Submitted for approval"
                  : saved.status),
            );
          }}
        />
      )}
      {modal?.row && name === "Calendar" ? (
        <Modal
          wide
          title={modal.row.id || modal.row.calendarId ? "Edit calendar" : "Add calendar"}
          close={close}
        >
          <CalendarForm
            {...{ Field, close }}
            row={modal.row}
            save={saveCalendarRecord}
          />
        </Modal>
      ) : modal?.row && name === "Beneficiaries" ? (
        <Modal
          wide
          title={
            modal.row.id || modal.row.Name ? "Edit beneficiary" : "Add beneficiary"
          }
          close={close}
        >
          <BeneficiaryForm
            {...{ data, Field }}
            record={modal.row.id || modal.row.Name ? modal.row : undefined}
            save={async (v) => {
              if (!(modal.row.id || modal.row.Name)) return addBeneficiary(v);
              const userId = current?.id || current?.userId || 0;
              const saved = isApiSession()
                ? await saveBeneficiary(
                    {
                      ...v,
                      id: modal.row.id || v.id,
                      beneficiaryId: modal.row.id || v.id,
                      companyId: modal.row.companyId || v.companyId,
                    },
                    data,
                    userId,
                  )
                : v;
              update(
                {
                  Beneficiaries: data.Beneficiaries.map((b) =>
                    b === modal.row || (modal.row.id && b.id === modal.row.id)
                      ? { ...b, ...saved }
                      : b,
                  ),
                },
                "Beneficiary updated",
              );
            }}
          />
        </Modal>
      ) : (
        view !== 8 &&
        modal?.row &&
        (name === "Roles" || name === "Users" ? (
          React.createElement(name === "Roles" ? RoleEditor : UserEditor, {
            data:
              name === "Users" && isApiSession()
                ? { ...data, Users: listedUsers }
                : data,
            close,
            row: modal.row,
            readOnly: !!modal.row.locked || !can(name, "Edit"),
            save: (v) => (name === "Users" ? saveMaster(v) : saveRoleMaster(v)),
          })
        ) : (
          <Editor
            {...{ name, close }}
            data={
              name === "Banks"
                ? {
                    ...data,
                    Banks: isApiSession() ? listedBanks : data.Banks,
                  }
                : name === "Registered forms" && isApiSession()
                  ? { ...data, "Registered forms": listedForms }
                  : data
            }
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
                  history.replaceState(null, "", LOGIN_PATH);
                  notifySuccess("Signed out");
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
    </div>
  );
}
