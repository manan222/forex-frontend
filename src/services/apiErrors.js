// Turns every failed API call into one ApiError with a message for the user.
// Screens only toast `err.message`, so all wording lives in this file.

import {
  hasInternet,
  isLocalAddress,
  reaches,
  setOnline,
} from "./connection.js";

export const messages = {
  offline:
    "Internet disconnected. Check your network connection and try again.",
  serverDown:
    "The server is not responding. It may be down or restarting. Try again in a few minutes.",
  timeout: "The server took too long to respond. Please try again.",
  // Trying again blindly could save the record twice.
  saveTimeout:
    "The server took too long to respond, so your change may or may not be saved. Reload the page and check before trying again.",
  tooLarge: "The file or request is too large for the server.",
  tooMany: "Too many requests. Wait a moment and try again.",
  conflict:
    "This record conflicts with existing data. Reload the page and try again.",
  loadFailed:
    "Part of the app could not be loaded. Reload the page and try again.",
  cors: "The browser blocked the server's response (CORS error). Ask the backend team to allow this site's address in the API CORS settings.",
  sessionExpired: "Your session has expired. Please sign in again.",
  badLogin: "Email, username or password is incorrect.",
  badPassword: "The current password is incorrect.",
  badRequest:
    "The request could not be completed. Check the details and try again.",
  forbidden:
    "You do not have permission to perform this action. Contact an administrator.",
  notFound: "The requested record or service was not found.",
  internal: "Internal server error. Kindly check backend logs.",
  cancelled: "The request was cancelled.",
};

// `status` is the HTTP status, or 0 when no readable response arrived.
export class ApiError extends Error {
  constructor(message, status, body) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

// Read the server's own explanation, if the body carries one.
export function messageFrom(body, fallback = "") {
  if (!body) return fallback;
  if (typeof body === "string") {
    const text = body.trim();
    // Proxies answer with whole HTML pages; never show those in a toast.
    return text && !text.startsWith("<") ? text : fallback;
  }
  if (typeof body !== "object") return fallback;
  if (typeof body.message === "string" && body.message.trim())
    return body.message.trim();
  if (body.errors && typeof body.errors === "object") {
    const text = Object.values(body.errors).flat().filter(Boolean).join(" ");
    if (text) return text;
  }
  return body.detail || body.title || fallback;
}

// Some endpoints report an expired token with a status other than 401.
export function isExpiredBody(body) {
  const text = messageFrom(body).toLowerCase();
  return text.includes("expired") && /token|session|jwt|login/.test(text);
}

// The server answered with an error status. `refusal` is the message for a 401
// that means a wrong password, not an expired session.
export function responseError(status, body, { refusal = "" } = {}) {
  // ASP.NET fills `title` with bare text such as "Not Found". Ignore it where
  // our own sentence says more.
  const specific = () =>
    messageFrom(
      body && typeof body === "object" ? { ...body, title: "" } : body,
    );
  let text;
  if (status === 401)
    text = refusal ? specific() || refusal : messages.sessionExpired;
  else if (status === 403) text = specific() || messages.forbidden;
  else if (status === 404) text = specific() || messages.notFound;
  else if (status === 408) text = messages.timeout;
  else if (status === 409) text = specific() || messages.conflict;
  else if (status === 413) text = messages.tooLarge;
  else if (status === 429) text = messages.tooMany;
  // A gateway answers 502, 503 or 504 when the API behind it is not running.
  else if ([502, 503, 504].includes(status)) text = messages.serverDown;
  else if (status >= 500) text = messages.internal;
  else text = messageFrom(body, messages.badRequest);
  return new ApiError(text, status, body);
}

// No readable response: no internet, timed out, blocked by CORS or server down.
export async function networkError(error, baseURL) {
  if (error.code === "ERR_CANCELED") return new ApiError(messages.cancelled, 0);
  if (typeof location === "undefined")
    return new ApiError(messages.serverDown, 0);
  const { origin } = new URL(baseURL, location.href);
  const timedOut = ["ECONNABORTED", "ETIMEDOUT"].includes(error.code);
  const [online, reachable] = await Promise.all([
    isLocalAddress(origin) || hasInternet(),
    // CORS applies only to another origin.
    !timedOut && origin !== location.origin && reaches(origin),
  ]);
  // An answer from the server proves the connection, even where a firewall
  // blocks the addresses of the internet check.
  if (reachable) {
    setOnline(true);
    return new ApiError(messages.cors, 0);
  }
  if (!online) return new ApiError(messages.offline, 0);
  if (!timedOut) return new ApiError(messages.serverDown, 0);
  const { method = "get", url = "" } = error.config || {};
  // Signing in or out saves nothing either.
  const reading = /^get$/i.test(method) || /Login\/Sign/i.test(url);
  return new ApiError(reading ? messages.timeout : messages.saveTimeout, 0);
}
