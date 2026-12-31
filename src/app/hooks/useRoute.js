import { useEffect, useState } from "react";
import {
  dashboardRoute,
  goTo,
  isUnknown,
  openOldLink,
  routeOf,
} from "../../routes/index.js";
import { VIEW } from "../views.js";

// The address with its query, which names the open report.
const address = () => location.pathname + location.search;

function currentRoute() {
  openOldLink();
  const path = address();
  if (isUnknown()) return { view: VIEW.notFound, path };
  return { view: dashboardRoute()?.view ?? VIEW.dashboard, path };
}

// The open screen, kept in step with the address bar. `onLeave` closes dialogs.
// `route` is a new object on every move, even to the same screen, so App.jsx
// can check the address again after the Back button.
export function useRoute(onLeave) {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    function back() {
      setRoute(currentRoute());
      onLeave();
    }
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  function go(view, { replace = false } = {}) {
    goTo(routeOf(view).path, replace);
    setRoute({ view, path: address() });
    onLeave();
    window.scrollTo(0, 0);
  }
  // Another address of the open screen, such as a report. Back skips it.
  function swap(path) {
    goTo(path, true);
    setRoute(currentRoute());
    window.scrollTo(0, 0);
  }
  return { route, view: route.view, path: route.path, go, swap };
}
