import { useRef, useState } from "react";
import { loadWorkspace, saveWorkspace } from "../../services/workspace.js";
import { notifyError, notifySuccess } from "../../components/notify.js";

const resolve = (changes, current) => ({
  ...current,
  ...(typeof changes === "function" ? changes(current) : changes),
});

// The workspace: every record the screens show, saved in local storage.
export function useWorkspace(closeDialog) {
  const [data, setData] = useState(loadWorkspace);
  // The newest data, readable inside async handlers that started before a render.
  const latest = useRef(data);
  // Closed after a session expires, so a late response cannot refill the
  // storage that was just cleared.
  const closed = useRef(false);

  function store(next) {
    latest.current = next;
    setData(next);
  }
  // Merge records loaded from the server.
  function patch(changes) {
    if (closed.current) return;
    const next = resolve(changes, latest.current);
    try {
      saveWorkspace(next);
    } catch (err) {
      // Still show what was loaded: only the browser copy failed.
      notifyError(err.message);
    }
    store(next);
  }
  // Save a user's change. Throws when the journal does not balance, so the
  // calling form can show the reason and stay open.
  function update(changes, message = "Changes saved", keepOpen = false) {
    if (closed.current) return;
    const next = resolve(changes, latest.current);
    saveWorkspace(next);
    store(next);
    if (!keepOpen) closeDialog();
    notifySuccess(message);
  }
  return {
    data,
    latest,
    patch,
    update,
    // Read storage again after signing in, or after the session is cleared.
    reload: () => {
      closed.current = false;
      store(loadWorkspace());
    },
    shut: () => {
      closed.current = true;
      store(loadWorkspace());
    },
  };
}
