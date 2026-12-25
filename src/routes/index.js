import { authRoutes, LOGIN_PATH } from "./authRoutes.js";
import { dashboardRoutes } from "./dashboardRoutes.js";

export { LOGIN_PATH };

// "/banks/" is the same address as "/banks", and "/" becomes "".
const trim = (path) => path.replace(/\/+$/, "");

// Only exact addresses match, so /banks/abc is not found.
const find = (routes, path) =>
  routes.find((route) => (route.paths || [route.path]).includes(trim(path)));

// The route of an address, or undefined when there is none.
export const authRoute = (path = location.pathname) => find(authRoutes, path);
export const dashboardRoute = (path = location.pathname) =>
  find(dashboardRoutes, path);

// True for an address that belongs to no page. "/" is the way in, not an error.
export const isUnknown = (path = location.pathname) =>
  trim(path) !== "" && !authRoute(path) && !dashboardRoute(path);

// The route of a page number, e.g. routeOf(VIEW.banks).
export const routeOf = (view) =>
  dashboardRoutes.find((route) => route.view === view);

// Protects the dashboard pages. Returns the address to redirect to, or "" when
// the user may stay. `home` is the first page of a signed-in user.
//   signed out: only the auth pages, everything else goes to login
//   signed in:  only the dashboard pages, "/" and login go home; an unknown
//               address stays and shows the Not Found page
export function redirectFor(signedIn, home, path = location.pathname) {
  if (!signedIn) return authRoute(path) ? "" : LOGIN_PATH;
  return dashboardRoute(path) || isUnknown(path) ? "" : home;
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
