import React, { useEffect, useState } from "react";
import { formApplication, modules } from "./staticData/data.js";
import { permits, prompt } from "./commonFunctions/access.js";
import {
  authRoute,
  goTo,
  LOGIN_PATH,
  redirectFor,
  routeOf,
} from "./routes/index.js";
import { isApiSession } from "./services/auth.js";
import { saveBeneficiary } from "./services/deltaApi.js";
import { notifySuccess } from "./components/notify.js";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { Header } from "./layout/header/Header.jsx";
import { Sidebar } from "./layout/sidebar/Sidebar.jsx";
import { PageSkeleton } from "./components/Loaders.jsx";
import { Letterhead } from "./documents/Letterhead.jsx";
import { NoAccess } from "./pages/no-access/NoAccess.jsx";
import { NotFound } from "./pages/not-found/NotFound.jsx";
import { AppContext } from "./app/AppContext.js";
import { roleMenus } from "./app/navigation.js";
import { VIEW } from "./app/views.js";
import { OpeningDialog } from "./app/dialogs/OpeningDialog.jsx";
import { ShellDialog } from "./app/dialogs/ShellDialog.jsx";
import { TransactionDialog } from "./app/dialogs/TransactionDialog.jsx";
import { useCatalogs } from "./app/hooks/useCatalogs.js";
import { useOpening } from "./app/hooks/useOpening.js";
import { useRoute } from "./app/hooks/useRoute.js";
import { useServerData } from "./app/hooks/useServerData.js";
import { useSession } from "./app/hooks/useSession.js";
import { useTransactions } from "./app/hooks/useTransactions.js";
import { useWorkspace } from "./app/hooks/useWorkspace.js";

// The application shell: session, shared data, navigation and the open page.
// `modal` is null, a shell dialog name, { trade } or { row } for a page's form.
export function App() {
  const [modal, show] = useState(null),
    [collapsed, collapse] = useState(false),
    [mobileMenu, setMobileMenu] = useState(false);
  const { opening, load, stopOpening } = useOpening();
  const close = () => show(null);

  const { route, view, go } = useRoute(() => {
    close();
    stopOpening();
    setMobileMenu(false);
  });
  const workspace = useWorkspace(close);
  const { data, patch, update } = workspace;
  const session = useSession(data, () => {
    close();
    stopOpening();
    workspace.shut();
    server.clearLists();
  });
  const { current: user, userId, ready } = session;
  const api = isApiSession();

  const missing = view === VIEW.notFound;
  const name = modules[view];
  const permitted = (form, right = "View") =>
    permits(data, user, form, right);
  const sessionOn = ready && api && !!user;
  const reportsPage = view === VIEW.reports;

  const server = useServerData({
    // No requests for a page the user may not open. Reports still loads so
    // GetUserReports can decide whether the page may open.
    enabled: sessionOn && (permitted(name) || reportsPage),
    session: sessionOn,
    view,
    username: session.username,
    workspace,
  });
  const { lists, setList, loading, userReportsOk, userReportsReady } = server;
  const canOpenReports = api
    ? userReportsOk && lists.userReports.length > 0
    : permitted("Reports");
  const can = (form, right = "View") =>
    permitted(form, right) ||
    (form === "Reports" &&
      canOpenReports &&
      (right === "View" || right === "Print"));
  const reportsChecking =
    api && reportsPage && !userReportsReady;
  const menus = roleMenus(user, data, canOpenReports);
  // The page a signed-in user starts on: the dashboard, or else the first page
  // their roles allow.
  const first = menus.flatMap((role) => role.items)[0]?.index;
  const home = can("Dashboard")
    ? VIEW.dashboard
    : (first ?? (canOpenReports ? VIEW.reports : VIEW.dashboard));
  // Protects every dashboard page, see redirectFor.
  const redirect = ready ? redirectFor(!!user, routeOf(home).path) : "";
  const catalogs = useCatalogs({ api, workspace, setList });

  const transactions = useTransactions({
    api,
    view,
    can,
    userId,
    workspace,
    lists,
    setList,
    catalogs,
    load,
    show,
  });

  // Used by the Beneficiaries page and from inside a TT payment.
  async function addBeneficiary(record, keepOpen = false) {
    const saved = api ? await saveBeneficiary(record, data, userId) : record;
    update(
      (current) => ({ Beneficiaries: [saved, ...current.Beneficiaries] }),
      "Beneficiary saved",
      keepOpen,
    );
    return saved;
  }

  // Ctrl or ⌘ + K opens the search, Escape closes the phone menu.
  useEffect(() => {
    function key(e) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k" && user && !modal) {
        e.preventDefault();
        show("search");
      }
      if (e.key === "Escape") setMobileMenu(false);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [user, modal]);

  useEffect(() => {
    if (!redirect) return;
    if (user) go(home, { replace: true });
    else goTo(redirect, true);
  }, [redirect, user, route]);

  if (!ready) return <PageSkeleton />;
  if (!user) {
    // No dashboard page renders below this point without a user. The effect
    // above corrects the address.
    const { Page } = authRoute() || authRoute(LOGIN_PATH);
    return (
      <Page
        data={data}
        onSignIn={(username) => {
          workspace.reload();
          session.enter(username);
          // "/" leads to the first page this user's roles allow.
          goTo("/", true);
          notifySuccess("Signed in");
        }}
      />
    );
  }

  // The effect above is about to open another page.
  if (redirect) return <PageSkeleton />;

  const app = {
    api,
    data,
    lists,
    setList,
    loading: api && loading,
    userReportsOk,
    patch,
    update,
    latest: workspace.latest,
    catalogs,
    load,
    modal,
    show,
    close,
    view,
    go,
    can,
    user,
    userId,
    signOut: async () => {
      await session.exit();
      close();
      server.clearLists();
    },
    title: missing
      ? "Page not found"
      : name === "Transfers"
        ? prompt(data, name) === "Transfers"
          ? "Journal Voucher"
          : prompt(data, name)
        : prompt(data, name),
    addBeneficiary,
    ...transactions,
  };
  const Page = routeOf(view)?.Page;
  return (
    <AppContext.Provider value={app}>
      <div
        className={
          "app " +
          (collapsed ? "collapsed " : "") +
          (mobileMenu ? "mobile" : "")
        }
      >
        {/* Behind the phone menu. Always there, so it can fade out as well. */}
        <div className="shade" onClick={() => setMobileMenu(false)} />
        <Sidebar
          menus={menus}
          loading={loading}
          view={view}
          pendingCount={transactions.pending.length}
          user={user}
          onOpen={go}
          onProfile={() => show("profile")}
        />
        <main>
          <Letterhead printOnly />
          <Header
            title={app.title}
            area={formApplication[name] || "Workspace"}
            onToggleMenu={() =>
              window.innerWidth <= 850
                ? setMobileMenu(!mobileMenu)
                : collapse(!collapsed)
            }
            onSearch={() => show("search")}
          />
          <div className="content">
            {missing ? (
              <NotFound onBack={() => go(home, { replace: true })} />
            ) : reportsChecking ? (
              <PageSkeleton />
            ) : can(name) || (reportsPage && canOpenReports) ? (
              <ErrorBoundary key={view}>
                <Page key={view} />
              </ErrorBoundary>
            ) : (
              <NoAccess
                page={app.title}
                onBack={
                  view === home ? null : () => go(home, { replace: true })
                }
              />
            )}
          </div>
        </main>
        <TransactionDialog />
        <ShellDialog />
        {opening && <OpeningDialog {...opening} close={stopOpening} />}
      </div>
    </AppContext.Provider>
  );
}
