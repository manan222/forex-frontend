// Turns every failed API call into one ApiError with a message for the user.
// Screens only toast `err.message`, so all wording lives in this file.

export const messages = {
  offline: "No internet connection. Check your network and try again.",
  serverDown:
    "The server is not responding. It may be down or restarting. Try again in a few minutes.",
  timeout: "The server took too long to respond. Please try again.",
  cors: "The browser blocked the server's response (CORS error). Ask the backend team to allow this site's address in the API CORS settings.",
  sessionExpired: "Your session has expired. Please sign in again.",
  badLogin: "Email, username or password is incorrect.",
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
  return (
    text.includes("expired") && /token|session|jwt|login/.test(text)
  );
}

// The server answered with an error status.
export function responseError(status, body, { signingIn = false } = {}) {
  // ASP.NET fills `title` with bare text such as "Not Found". Ignore it where
  // our own sentence says more.
  const specific = () =>
    messageFrom(
      body && typeof body === "object" ? { ...body, title: "" } : body,
    );
  let text;
  if (status === 401)
    text = signingIn
      ? specific() || messages.badLogin
      : messages.sessionExpired;
  else if (status === 403) text = specific() || messages.forbidden;
  else if (status === 404) text = specific() || messages.notFound;
  else if (status === 408) text = messages.timeout;
  // A gateway answers 502, 503 or 504 when the API behind it is not running.
  else if ([502, 503, 504].includes(status)) text = messages.serverDown;
  else if (status >= 500) text = messages.internal;
  else text = messageFrom(body, messages.badRequest);
  return new ApiError(text, status, body);
}

// Browsers hide CORS details from scripts: a CORS block and a dead server both
// surface as a bare "Network Error". A no-cors request tells them apart. It
// resolves (with an unreadable response) whenever the server is reachable.
let probe = null;
function serverReachable(origin) {
  // Parallel failures share one probe.
  probe ??= fetch(origin, {
    mode: "no-cors",
    credentials: "omit",
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  })
    .then(
      () => true,
      () => false,
    )
    .finally(() => {
      probe = null;
    });
  return probe;
}

// No readable response: offline, timed out, blocked by CORS or server down.
export async function networkError(error, baseURL) {
  if (error.code === "ERR_CANCELED")
    return new ApiError(messages.cancelled, 0);
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    return new ApiError(messages.offline, 0);
  if (["ECONNABORTED", "ETIMEDOUT"].includes(error.code))
    return new ApiError(messages.timeout, 0);
  if (typeof location !== "undefined") {
    const origin = new URL(baseURL, location.href).origin;
    // CORS applies only to another origin.
    if (origin !== location.origin && (await serverReachable(origin)))
      return new ApiError(messages.cors, 0);
  }
  return new ApiError(messages.serverDown, 0);
}
