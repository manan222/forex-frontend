import axios from "axios";
import { PAGE_SIZE } from "../domain/pages.js";

// Shared Axios client for the Delta Forex API.
const API_BASE = "https://demo1.hateemtech.com/api/";

export function apiBase() {
  return (import.meta.env?.VITE_API_BASE_URL || API_BASE).replace(/\/?$/, "/");
}

function messageFrom(body, fallback) {
  if (!body) return fallback;
  if (typeof body === "string" && body.trim()) return body.trim();
  if (body.message) return body.message;
  if (body.errors) {
    const text = Object.values(body.errors).flat().filter(Boolean).join(" ");
    if (text) return text;
  }
  return body.title || fallback;
}

export class ApiError extends Error {
  constructor(message, status, body) {
    super(message);
    this.status = status;
    this.body = body;
  }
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
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (!error.response)
      return Promise.reject(
        new ApiError("The server could not be reached.", 0),
      );
    const { status, data } = error.response;
    const code = status === 302 ? 401 : status;
    const fallback =
      code === 401
        ? "Sign in to continue."
        : code >= 500
          ? "The server could not complete sign-in for this account."
          : "The request could not be completed.";
    return Promise.reject(new ApiError(messageFrom(data, fallback), code, data));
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

export async function apiPost(path, body, query) {
  const { data } = await api.post(path, body ?? {}, {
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

export function pageOf(payload, pageNumber = 1, pageSize = PAGE_SIZE) {
  const rows = Array.isArray(payload)
    ? payload
    : payload?.data || payload?.items || [];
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

// Follow every page of a GetAll list.
export async function apiGetAll(path, pageSize = PAGE_SIZE) {
  const rows = [];
  let pageNumber = 1;
  let totalPages = 1;
  do {
    const page = pageOf(
      await apiGet(path, { pageNumber, pageSize }),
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
