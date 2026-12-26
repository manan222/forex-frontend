import { notifyError } from "../../components/notify.js";

// Reads that must not keep a form closed. When one fails, for example with a
// 403, the user sees the reason and the form opens with `fallback` instead.
// Only an expired session (401) still stops it, as that leads to sign in.
export async function orElse(request, fallback, note = "") {
  try {
    return await request;
  } catch (err) {
    if (err.status === 401) throw err;
    const text = String(err.message || "The request failed.").trim();
    notifyError((/[.!?]$/.test(text) ? text : text + ".") + note);
    return fallback;
  }
}

// The details of a record, or the listed row when they cannot be read. A row
// that is not `complete` lacks lines that saving would then remove on the
// server. It is marked `unread`: the form opens, but does not save.
export function detailsOr(request, listed, complete = true) {
  return complete
    ? orElse(request, listed, " The form shows the values from the list.")
    : orElse(
        request,
        { ...listed, unread: true },
        " The form opens without these details and cannot be saved.",
      );
}

export function requireDetails(record) {
  if (record?.unread)
    throw Error(
      "Some details of this record could not be read, so it cannot be saved. Close the form and open it again.",
    );
}
