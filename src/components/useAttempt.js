import { useState } from "react";
import { toastOnFail } from "./notify.js";
import { useBusy } from "./useBusy.js";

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
        warn(
          fallback || err.message || "Something went wrong. Please try again.",
        );
      }
    });
  return { error, warn, busy, attempt };
}
