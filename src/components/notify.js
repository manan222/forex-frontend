import { toast } from "react-toastify";
import { messages } from "../services/apiErrors.js";
import { raiseToastLayer } from "./ToastHost.jsx";

const options = {
  autoClose: 4500,
  hideProgressBar: true,
  closeOnClick: true,
  pauseOnHover: true,
};

function textOf(message) {
  return String(message || "").trim();
}

function show(kind, text) {
  toast[kind](text, { ...options, toastId: kind + ":" + text });
  queueMicrotask(raiseToastLayer);
}

let lastSuccess = "";

export function notifySuccess(message) {
  const text = textOf(message);
  if (!text) return;
  show("success", text);
  lastSuccess = "success:" + text;
}

// A dialog calls this when it opens: the toast would cover its close button.
export function clearSuccess() {
  if (lastSuccess) toast.dismiss(lastSuccess);
  lastSuccess = "";
}

export function notifyError(message) {
  const text = textOf(message);
  // OfflineBar already says so, for as long as it lasts.
  if (text && text !== messages.offline) show("error", text);
}

export function notifyInfo(message) {
  const text = textOf(message);
  if (text) show("info", text);
}

/** Keep the inline form message and toast failed actions. */
export function toastOnFail(setMessage) {
  return (message) => {
    const text = message ?? "";
    setMessage(text);
    notifyError(text);
  };
}

export function toastOnNote(setMessage) {
  return (message) => {
    const text = message ?? "";
    setMessage(text);
    notifyInfo(text);
  };
}
