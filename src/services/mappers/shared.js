const pad = (n) => String(n).padStart(2, "0");

export function asDate(value) {
  if (!value) return "";
  let iso = "";
  if (typeof value === "string") iso = value.slice(0, 10);
  else if (value.year)
    iso = value.year + "-" + pad(value.month) + "-" + pad(value.day);
  return !iso || iso.startsWith("0001-") ? "" : iso;
}

export function asTime(value) {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 5);
  if (value.hour !== undefined)
    return pad(value.hour) + ":" + pad(value.minute);
  return "";
}

// DateOnly and TimeOnly travel as ISO date and time strings.
export function asApiDate(value) {
  return asDate(value) || null;
}

export function asApiTime(value) {
  const time = asTime(value);
  return time ? time + ":00" : null;
}

export function asApiDateTime(value) {
  const date = asDate(value);
  return date ? date + "T00:00:00" : null;
}

// The API writes "off" in several ways. Anything else counts as on.
export const isOff = (value) =>
  [false, "false", 0, "0", "Inactive", "Revoked"].includes(value);

export const active = (value) => (isOff(value) ? "Inactive" : "Active");

// Some answers wrap the record, e.g. { role: {…}, functions: […] }. Returns the
// wrapped record, or the answer itself.
export function unwrapKey(raw, key) {
  const nested = raw?.[key];
  return nested && typeof nested === "object" ? nested : raw;
}

export function asList(value) {
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value.$values)) return value.$values;
  return null;
}

export function field(raw, ...names) {
  if (!raw || typeof raw !== "object") return undefined;
  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(raw, name)) return raw[name];
  }
  const keys = Object.keys(raw);
  for (const name of names) {
    const found = keys.find(
      (key) => key.toLowerCase() === String(name).toLowerCase(),
    );
    if (found) return raw[found];
  }
  return undefined;
}

// A mapped answer without its blank values, so spreading it over a record keeps
// what was entered wherever the server left a field out.
export const filled = (remote) =>
  Object.fromEntries(
    Object.entries(remote).filter(
      ([, value]) => value !== "" && value !== null && value !== undefined,
    ),
  );

export function firstList(...values) {
  for (const value of values) {
    const list = asList(value);
    if (list?.length) return list;
  }
  return [];
}

export const isOn = (value) => [true, "true", 1, "1"].includes(value);

export function named(list, id, key = "id") {
  return (list || []).find((row) => row[key] && row[key] === id);
}

// The status words of the API, in any case, as the screens name them.
const statusNames = {
  draft: "Draft",
  post: "Posted",
  posted: "Posted",
  cancel: "Cancelled",
  canceled: "Cancelled",
  cancelled: "Cancelled",
};
export function statusName(status) {
  const text = String(status ?? "").trim();
  return statusNames[text.toLowerCase()] || text;
}
