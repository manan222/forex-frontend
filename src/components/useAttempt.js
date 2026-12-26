import { useState } from "react";
import { messages } from "../services/apiErrors.js";
import { hasInternet, isNetworkFailure } from "../services/connection.js";
import { toastOnFail } from "./notify.js";
import { useBusy } from "./useBusy.js";

// The message for a failed task. A lost connection is named even when the caller
// has its own message, as trying again would not help.
async function reasonOf(err, fallback) {
  if (isNetworkFailure(err))
    return (await hasInternet())
      ? fallback || messages.loadFailed
      : messages.offline;
  return fallback || err.message || "Something went wrong. Please try again.";
}

// Saving in a form: one save at a time, with the reason shown when it fails.
//   attempt(task)  run an async task. `fallback` replaces its error message.
//   warn(text)     show a message, or clear it with ""
export function useAttempt() {
  const [error, setError] = useState(""),
    warn = toastOnFail(setError),
    [busy, run] = useBusy();
  const attempt = (task, fallback) =>
    run(async () => {
      try {
        await task();
      } catch (err) {
        warn(await reasonOf(err, fallback));
      }
    });
  return { error, warn, busy, attempt };
}
