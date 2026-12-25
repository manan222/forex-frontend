import React, { useState } from "react";
import { Modal } from "./Modal.jsx";
import { toastOnFail } from "./notify.js";
import { useBusy } from "./useBusy.js";

// Dialog with a form: runs one save at a time and shows its error.
// `check` returns a message, or "" when the values can be saved.
export function RecordForm({
  title,
  submitLabel = "Save changes",
  wide,
  check,
  save,
  close,
  children,
}) {
  const [error, setError] = useState(""),
    warn = toastOnFail(setError),
    [busy, run] = useBusy();
  function submit(e) {
    e.preventDefault();
    const problem = check?.();
    if (problem) return warn(problem);
    run(async () => {
      try {
        await save();
      } catch (err) {
        warn(err.message);
      }
    });
  }
  const cancel = () => !busy && close();
  return (
    <Modal title={title} close={cancel} wide={wide}>
      <form onSubmit={submit}>
        <div className="fields">{children}</div>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy} onClick={cancel}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : submitLabel}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
