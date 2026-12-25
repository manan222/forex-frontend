import { useRef, useState } from "react";
import { notifyError } from "../../components/notify.js";

// Reads what a dialog needs before it opens. `opening` is the title and width
// of the dialog that shows the spinner meanwhile, or null.
export function useOpening() {
  const [opening, setOpening] = useState(null);
  const current = useRef(null);

  function stopOpening() {
    current.current = null;
    setOpening(null);
  }
  // Returns the task's result. A failure is shown as a toast and returns
  // undefined, so callers stop there instead of opening a form. The same goes
  // for a dialog the user closed, or a page they left, before it was ready.
  async function load(task, { title = "Loading record", wide = false } = {}) {
    const request = { title, wide };
    const wanted = () => current.current === request;
    current.current = request;
    setOpening(request);
    try {
      const result = await task();
      return wanted() ? result : undefined;
    } catch (err) {
      if (wanted()) notifyError(err.message);
      return undefined;
    } finally {
      if (wanted()) stopOpening();
    }
  }
  return { opening, load, stopOpening };
}
