import React from "react";
import { Modal } from "./Modal.jsx";
import { useAttempt } from "./useAttempt.js";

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
  const { error, warn, busy, attempt } = useAttempt();
  function submit(e) {
    e.preventDefault();
    const problem = check?.();
    if (problem) return warn(problem);
    attempt(() => save());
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
