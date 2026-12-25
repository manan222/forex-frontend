import React, { useEffect, useState } from "react";
import { modules } from "./staticData/data.js";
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
import { PageHeading } from "./components/PageHeading.jsx";
import { Header } from "./layout/header/Header.jsx";
import { Sidebar } from "./layout/sidebar/Sidebar.jsx";
import { PageSkeleton } from "./components/Loaders.jsx";
import { Letterhead } from "./documents/Letterhead.jsx";
import { AppContext } from "./app/AppContext.js";
import { roleMenus } from "./app/navigation.js";
import { VIEW } from "./app/views.js";
import { OpeningDialog } from "./app/dialogs/OpeningDialog.jsx";
import { ShellDialog } from "./app/dialogs/ShellDialog.jsx";
import { TransactionDialog } from "./app/dialogs/TransactionDialog.jsx";
import { useCatalogs } from "./app/hooks/useCatalogs.js";
import { useConnectionNotice } from "./app/hooks/useConnectionNotice.js";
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

  useConnectionNotice();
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
  const server = useServerData({
    enabled: ready && api && !!user,
    view,
    username: session.username,
    userId,
    workspace,
  });
  const { lists, setList, loading } = server;
  const catalogs = useCatalogs({ api, workspace, setList });

  const name = modules[view];
  const can = (form, right = "View") => permits(data, user, form, right);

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
  const menus = roleMenus(user, data);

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

  // Protect every dashboard page, see redirectFor. A signed-in user without
  // access to the open page goes to the first one their roles allow.
  useEffect(() => {
    if (!ready) return;
    const first = menus.flatMap((role) => role.items)[0]?.index;
    const home = can("Dashboard") ? VIEW.dashboard : (first ?? VIEW.dashboard);
    const redirect = redirectFor(!!user, routeOf(home).path);
    if (!user) {
      if (redirect) goTo(redirect, true);
    } else if (redirect) go(home, { replace: true });
    else if (!can(name) && first !== undefined && first !== view)
      go(first, { replace: true });
  }, [ready, user, route, data]);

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
          go(VIEW.dashboard, { replace: true });
          notifySuccess("Signed in");
        }}
      />
    );
  }

  const app = {
    api,
    data,
    lists,
    setList,
    loading: api && loading,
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
    title: prompt(data, name),
    addBeneficiary,
    ...transactions,
  };
  const { Page } = routeOf(view);
  return (
    <AppContext.Provider value={app}>
      <div
        className={
          "app " + (collapsed ? "collapsed " : "") + (mobileMenu ? "mobile" : "")
        }
      >
        {mobileMenu && (
          <div className="shade" onClick={() => setMobileMenu(false)} />
        )}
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
            onToggleMenu={() =>
              window.innerWidth <= 850
                ? setMobileMenu(!mobileMenu)
                : collapse(!collapsed)
            }
            onSearch={() => show("search")}
          />
          <div className="content">
            {can(name) ? (
              <ErrorBoundary key={view}>
                <Page key={view} />
              </ErrorBoundary>
            ) : (
              <>
                <PageHeading title={app.title} />
                <p>Select an available module from the sidebar.</p>
              </>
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
