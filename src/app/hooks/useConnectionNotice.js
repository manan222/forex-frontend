import { useEffect } from "react";
import { messages } from "../../services/apiErrors.js";
import { notifyError, notifySuccess } from "../../components/notify.js";

// Tell the user as soon as the browser loses or regains its connection.
export function useConnectionNotice() {
  useEffect(() => {
    const lost = () => notifyError(messages.offline);
    const back = () => notifySuccess("You are back online.");
    window.addEventListener("offline", lost);
    window.addEventListener("online", back);
    return () => {
      window.removeEventListener("offline", lost);
      window.removeEventListener("online", back);
    };
  }, []);
}
