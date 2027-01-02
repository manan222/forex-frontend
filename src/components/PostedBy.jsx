import React from "react";

const pad = (n) => String(n).padStart(2, "0");

// "dd.mm.yyyy hh:mm:ss". The server sends its own clock without a zone, so the
// value is shown as it was recorded, not shifted to the reader's time zone.
export function actedAt(value) {
  if (!value) return "";
  const text = String(value);
  const [date, rest = ""] = text.split("T");
  const [y, m, d] = date.split("-");
  if (!y || !m || !d) return "";
  const [h = "00", min = "00", s = "00"] = rest.slice(0, 8).split(":");
  return `${pad(d)}.${pad(m)}.${y} ${pad(h)}:${pad(min)}:${pad(s.slice(0, 2))}`;
}

// Who posted or cancelled a transaction, and when: "Posted by sysadmin at
// 02.01.2027 14:30:05". Shared by every form that shows a settled transaction,
// so the wording and the format stay the same. Whatever the server leaves out
// is left out of the line rather than shown as a blank.
export function PostedBy({ status, actor, actedOn }) {
  const verb =
    String(status || "").toLowerCase() === "cancelled" ? "Cancelled" : "Posted";
  const at = actedAt(actedOn);
  return (
    <small>
      {verb}
      {actor ? " by " + actor : ""}
      {at ? " at " + at : ""}
    </small>
  );
}
