import { modules } from "./demo/data.js";
import { apiFormName, uiFormName } from "./services/mappers.js";

export const pages = [
  { index: 0, path: "/dashboard", module: "Dashboard" },
  { index: 1, path: "/transactions", module: "Transactions" },
  { index: 2, path: "/forex-desk", module: "Forex desk" },
  { index: 3, path: "/payments", module: "Payments" },
  { index: 4, path: "/transfers", module: "Transfers" },
  { index: 5, path: "/expenses", module: "Expenses" },
  { index: 6, path: "/approvals", module: "Approvals" },
  { index: 7, path: "/banks", module: "Banks" },
  { index: 8, path: "/companies", module: "Companies" },
  { index: 9, path: "/beneficiaries", module: "Beneficiaries" },
  { index: 10, path: "/chart-of-accounts", module: "Chart of accounts" },
  { index: 11, path: "/opening-balances", module: "Opening balances" },
  { index: 12, path: "/users", module: "Users" },
  { index: 13, path: "/roles", module: "Roles" },
  { index: 14, path: "/calendar", module: "Calendar" },
  { index: 15, path: "/reports", module: "Reports" },
  { index: 16, path: "/registered-forms", module: "Registered forms" },
  { index: 17, path: "/lists-of-values", module: "Lists of values" },
  { index: 18, path: "/loan-receipts", module: "Loan receipts" },
];

const hashPaths = {
  "#beneficiaries": "/beneficiaries",
  "#banks": "/banks",
  "#transfers": "/transfers",
  "#companies": "/companies",
  "#payments": "/payments",
  "#approvals": "/approvals",
  "#expenses": "/expenses",
  "#loan-receipts": "/loan-receipts",
  "#reports": "/reports",
  "#reports/example": "/reports/example",
  "#reports/ageing": "/reports/ageing",
  "#reports/receivables": "/reports/receivables",
  "#reports/tt": "/reports/tt",
};

export const LOGIN_PATH = "/login";

export function pathFor(index) {
  return pages.find((page) => page.index === index)?.path || "/dashboard";
}

export function isLoginPath(pathname = location.pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  return path === "/" || path === LOGIN_PATH;
}

export function moduleForPath(pathname = location.pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/" || path === LOGIN_PATH) return "";
  if (path === "/reports" || path.startsWith("/reports/")) return "Reports";
  return pages.find((page) => page.path === path)?.module || "";
}

export function indexForPath(pathname = location.pathname) {
  const module = moduleForPath(pathname);
  const index = modules.indexOf(module);
  return index >= 0 ? index : 0;
}

export function pathForFunction(functionName) {
  const module = uiFormName(functionName);
  return pages.find((page) => page.module === module)?.path || "";
}

export function indexForFunction(functionName) {
  const module = uiFormName(functionName);
  return modules.indexOf(module);
}

export function functionNameFor(module) {
  return apiFormName(module);
}

export function migrateLocation() {
  const hash = location.hash;
  if (hashPaths[hash] || hash.startsWith("#reports")) {
    const next =
      hashPaths[hash] ||
      (hash.includes("ageing")
        ? "/reports/ageing"
        : hash.includes("example")
          ? "/reports/example"
          : hash.endsWith("/receivables")
            ? "/reports/receivables"
            : hash.endsWith("/tt")
              ? "/reports/tt"
              : "/reports");
    history.replaceState(null, "", next);
  }
}

export function goPath(path) {
  if (location.pathname + location.search !== path)
    history.pushState(null, "", path);
}
