// Finds out why a request got no answer. The browser gives the same bare error
// for no internet, a dead server and a CORS block.

// Whether the app counts as connected. OfflineBar.jsx shows it.
let online = typeof navigator === "undefined" || navigator.onLine !== false;
const listeners = new Set();
export const isOnline = () => online;
export function setOnline(next) {
  if (next === online) return;
  online = next;
  listeners.forEach((listener) => listener());
}
export function onConnectionChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Small public addresses made for connection checks. They get no app data.
const checks = [
  "https://www.gstatic.com/generate_204",
  "https://1.1.1.1/cdn-cgi/trace",
];
const running = new Map(); // Parallel failures share one check per address.

// Whether an address answers at all. A no-cors request resolves, with an answer
// that cannot be read, whenever something is there.
export function reaches(url) {
  if (!running.has(url))
    running.set(
      url,
      fetch(url, {
        mode: "no-cors",
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(5000),
      })
        .then(
          () => true,
          () => false,
        )
        .finally(() => running.delete(url)),
    );
  return running.get(url);
}

// `navigator.onLine` is only reliable when false: it stays true on a network
// that has no internet. So ask, and one answer is enough.
async function checkInternet() {
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    return false;
  return Promise.any(
    checks.map(async (url) => {
      if (!(await reaches(url))) throw Error("No answer");
      return true;
    }),
  ).catch(() => false);
}

export async function hasInternet() {
  const found = await checkInternet();
  setOnline(found);
  return found;
}

// A server on this computer works without internet.
export const isLocalAddress = (url) =>
  /^(localhost|127\.|\[::1\])/i.test(new URL(url).hostname);

// A failed fetch or a code file that could not be loaded, as browsers word it.
export const isNetworkFailure = (err) =>
  err instanceof TypeError &&
  /fetch|network|load failed|import/i.test(err.message);
