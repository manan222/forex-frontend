import { authRoutes, LOGIN_PATH } from "./authRoutes.js";
import { dashboardRoutes } from "./dashboardRoutes.js";

export { LOGIN_PATH };

// A route also matches the addresses below it, e.g. /reports/ageing.
const find = (routes, path) =>
  routes.find(
    (route) => path === route.path || path.startsWith(route.path + "/"),
  );

// The route of an address, or undefined when there is none.
export const authRoute = (path = location.pathname) => find(authRoutes, path);
export const dashboardRoute = (path = location.pathname) =>
  find(dashboardRoutes, path);

// The route of a page number, e.g. routeOf(VIEW.banks).
export const routeOf = (view) =>
  dashboardRoutes.find((route) => route.view === view);

// Protects the dashboard pages. Returns the address to redirect to, or "" when
// the user may stay. `home` is the first page of a signed-in user.
//   signed out: only the auth pages, everything else goes to login
//   signed in:  only the dashboard pages, login and unknown addresses go home
export function redirectFor(signedIn, home, path = location.pathname) {
  if (!signedIn) return authRoute(path) ? "" : LOGIN_PATH;
  return dashboardRoute(path) ? "" : home;
}

// `replace` leaves the current address out of the Back button's history.
export function goTo(path, replace = false) {
  if (location.pathname + location.search === path) return;
  if (replace) history.replaceState(null, "", path);
  else history.pushState(null, "", path);
}

// Links saved before the app had paths, e.g. /#banks, open /banks.
export function openOldLink() {
  const path = "/" + location.hash.slice(1);
  if (dashboardRoute(path)) history.replaceState(null, "", path);
}
