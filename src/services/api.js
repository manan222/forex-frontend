import axios from "axios";
import { PAGE_SIZE } from "../commonFunctions/pages.js";
import {
  ApiError,
  isExpiredBody,
  messages,
  networkError,
  responseError,
} from "./apiErrors.js";
import { setOnline } from "./connection.js";

export { ApiError };

// Shared Axios client for the Delta Forex API. The address comes from
// VITE_API_BASE_URL in .env. This one is used only when that is not set.
const API_BASE = "https://api.deltafxbureau.com/api/";

export function apiBase() {
  return (import.meta.env?.VITE_API_BASE_URL || API_BASE).replace(/\/?$/, "/");
}

export const TOKEN_KEY = "delta-api-token";
// Signed-in server profile, written by auth.js.
export const API_SESSION_KEY = "delta-api-session";
export const AUTH_EXPIRED_EVENT = "delta-auth-expired";

export function currentToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function storeToken(token) {
  if (!token) return;
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore quota or private-mode storage errors */
  }
}

const TOKEN_KEYS = [
  "token",
  "Token",
  "accessToken",
  "access_token",
  "jwt",
  "jwtToken",
  "authToken",
  "bearerToken",
];

export function readToken(payload) {
  if (!payload) return "";
  if (typeof payload === "string") {
    const text = payload.trim();
    return text.split(".").length === 3 ? text : "";
  }
  if (typeof payload !== "object") return "";
  for (const key of TOKEN_KEYS) {
    const value = payload[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  for (const key of ["data", "result", "user", "value"]) {
    const nested = readToken(payload[key]);
    if (nested) return nested;
  }
  return "";
}

// Sign-in and sign-out answer 401 for their own reasons, not for expiry.
function isAuthCall(url = "") {
  return /Login\/Sign(In|Out)/i.test(String(url));
}

// The message for a 401 that refuses a password, or "" when it means expiry.
// Change password needs a token too: a rejected token answers with no body, a
// wrong current password with a reason.
function refusalOf(url = "", body) {
  if (isAuthCall(url)) return messages.badLogin;
  const refused = /GenericList\/ChangePassword/i.test(String(url)) && body;
  return refused && !isExpiredBody(body) ? messages.badPassword : "";
}

function hasServerSession() {
  try {
    return !!(
      currentToken() ||
      localStorage.getItem(API_SESSION_KEY) ||
      sessionStorage.getItem(API_SESSION_KEY)
    );
  } catch {
    return false;
  }
}

// End the session: clear everything this app stored in the browser, then let
// useSession.js show the message and open the login page. Storage is cleared
// synchronously, so parallel 401 responses raise the event only once.
function expireSession(config) {
  if (!hasServerSession()) return;
  // Ignore a late answer to a request sent before the current sign-in.
  const sent = config?.headers?.Authorization;
  if (sent && currentToken() && sent !== "Bearer " + currentToken()) return;
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {
    /* storage can be unavailable in private mode */
  }
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
}

export const api = axios.create({
  withCredentials: true,
  timeout: 15000,
  maxRedirects: 0,
  headers: {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
  },
});

api.interceptors.request.use((config) => {
  config.baseURL = apiBase();
  const token = currentToken();
  if (token) config.headers.Authorization = "Bearer " + token;
  return config;
});

api.interceptors.response.use(
  (response) => {
    setOnline(true);
    if (!isAuthCall(response.config?.url) && isExpiredBody(response.data)) {
      expireSession(response.config);
      throw new ApiError(messages.sessionExpired, 401, response.data);
    }
    return response;
  },
  async (error) => {
    if (!error.response) throw await networkError(error, apiBase());
    setOnline(true); // An error status is an answer too.
    const { status, data } = error.response;
    const authCall = isAuthCall(error.config?.url);
    const refusal = refusalOf(error.config?.url, data);
    // A redirect to a login page and an "expired" body both mean 401.
    const code =
      status === 302 ||
      // Not for 5xx: SQL errors also say "timeout expired … login".
      (!authCall && status < 500 && isExpiredBody(data))
        ? 401
        : status;
    if (code === 401 && !refusal) expireSession(error.config);
    throw responseError(code, data, { refusal });
  },
);

function cleanQuery(query) {
  if (!query) return undefined;
  return Object.fromEntries(
    Object.entries(query).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );
}

const inflightGets = new Map();

export async function apiGet(path, query) {
  const params = cleanQuery(query);
  const key = path + "?" + JSON.stringify(params || {});
  if (inflightGets.has(key)) return inflightGets.get(key);
  const pending = api
    .get(path, { params })
    .then((response) => response.data)
    .finally(() => inflightGets.delete(key));
  inflightGets.set(key, pending);
  return pending;
}

export async function apiPost(path, body, query, config) {
  const { data } = await api.post(path, body ?? {}, {
    ...config,
    params: cleanQuery(query),
  });
  return data;
}

export async function apiPut(path, body, query) {
  const { data } = await api.put(path, body ?? {}, {
    params: cleanQuery(query),
  });
  return data;
}

export async function apiDelete(path) {
  const { data } = await api.delete(path);
  return data;
}

function pageRows(payload) {
  const candidates = [
    payload,
    payload?.data,
    payload?.items,
    payload?.$values,
    payload?.data?.data,
    payload?.data?.items,
    payload?.data?.$values,
  ];
  return candidates.find(Array.isArray) || [];
}

export function pageOf(payload, pageNumber = 1, pageSize = PAGE_SIZE) {
  const rows = pageRows(payload);
  const totalRecords = payload?.totalRecords ?? rows.length;
  return {
    rows,
    totalRecords,
    pageNumber: payload?.pageNumber || pageNumber,
    pageSize: payload?.pageSize || pageSize,
    totalPages:
      payload?.totalPages ||
      Math.max(1, Math.ceil(totalRecords / pageSize) || 1),
  };
}

// Follow every page of a GetAll list. `query` holds its other parameters.
export async function apiGetAll(path, pageSize = PAGE_SIZE, query = {}) {
  const rows = [];
  let pageNumber = 1;
  let totalPages = 1;
  do {
    const page = pageOf(
      await apiGet(path, { ...query, pageNumber, pageSize }),
      pageNumber,
      pageSize,
    );
    rows.push(...page.rows);
    totalPages = page.totalPages;
    pageNumber += 1;
  } while (pageNumber <= totalPages);
  return rows;
}

export function unwrap(payload) {
  if (!payload || typeof payload !== "object") return payload;
  if (payload.data && !Array.isArray(payload.data)) return payload.data;
  return payload;
}

// The same calls, returning the record itself when the answer wraps it in
// `data`.
export const getRecord = async (path, query) =>
  unwrap(await apiGet(path, query));
export const postRecord = async (path, body, query) =>
  unwrap(await apiPost(path, body, query));
export const putRecord = async (path, body, query) =>
  unwrap(await apiPut(path, body, query));
export const deleteRecord = async (path) => unwrap(await apiDelete(path));
