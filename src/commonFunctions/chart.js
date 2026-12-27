import { natureCodes } from "../staticData/data.js";

// Chart of accounts: five levels coded 1 / 1-10 / 1-10-01 / 1-10-01-01 /
// 1-10-01-01-0001. Only active level 5 accounts take postings.

export const LEVELS = 5;
const width = [0, 1, 2, 2, 2, 4];

export const chartOf = (data) => data["Chart of accounts"];
export const childrenOf = (data, code) =>
  chartOf(data)
    .filter((a) => a.Parent === code)
    .sort((a, b) => a.Code.localeCompare(b.Code, "en", { numeric: true }));
export const roots = (data) => childrenOf(data, "Root");

export const postingAccounts = (data) =>
  chartOf(data).filter((a) => a.Level === LEVELS && a.Status !== "Inactive");

// The accounts offered for the lines of an expense or loan receipt. The server has
// a list of its own for them; a demo session offers every posting account.
export const entryAccounts = (data) =>
  data["Entry accounts"] || postingAccounts(data);

// Parent chain from level 1 down to the account itself.
export function lineage(data, code) {
  const chain = [];
  let a = chartOf(data).find((x) => x.Code === code);
  while (a) {
    chain.unshift(a);
    a = chartOf(data).find((x) => x.Code === a.Parent);
  }
  return chain;
}

// Segment for the n-th child (1-based) at a level: level 2 steps by ten.
function segment(level, n) {
  const value = level === 2 ? n * 10 : n;
  const text = String(value).padStart(width[level], "0");
  return text.length > width[level] ? null : text;
}

// Next free code under a parent, or null when the level is full.
export function nextCode(data, parent) {
  const level = parent.Level + 1;
  if (level > LEVELS) return null;
  const used = childrenOf(data, parent.Code).map(
    (a) => +a.Code.split("-").at(-1),
  );
  const step = level === 2 ? 10 : 1;
  const next = Math.floor(Math.max(0, ...used) / step) + 1;
  const seg = segment(level, next);
  return seg && parent.Code + "-" + seg;
}

// Rebuild codes for workspaces saved with the older 1 / 11 / 111 format and
// rewrite account references in postings, vouchers and opening balances.
export function upgradeChart(data) {
  if (data.chartVersion >= 2) return data;
  const old = chartOf(data),
    known = new Set(old.map((a) => a.Code)),
    map = {},
    next = [];
  const sorted = (list) =>
    [...list].sort((a, b) =>
      a.Code.localeCompare(b.Code, "en", { numeric: true }),
    );
  const used = new Set();
  function visit(a, code, level, parent) {
    map[a.Code] = code;
    next.push({
      ...a,
      Code: code,
      Parent: parent,
      Level: level,
      Status: a.Status || "Active",
    });
    if (level === LEVELS) return;
    sorted(old.filter((c) => c.Parent === a.Code)).forEach((c, i) => {
      const seg = segment(level + 1, i + 1);
      if (seg) visit(c, code + "-" + seg, level + 1, code);
    });
  }
  for (const r of sorted(
    old.filter((a) => a.Parent === "Root" || !known.has(a.Parent)),
  )) {
    let code = natureCodes[r.Nature];
    for (let d = 6; used.has(code) && d <= 9; d++) code = String(d);
    if (used.has(code)) continue;
    used.add(code);
    visit(r, code, 1, "Root");
  }
  for (const [nature, code] of Object.entries(natureCodes))
    if (!used.has(code))
      next.push({
        Code: code,
        Name: nature === "Income" ? "Revenue" : nature,
        Nature: nature,
        Parent: "Root",
        Level: 1,
        Status: "Active",
      });
  data["Chart of accounts"] = next;
  for (const o of data["Opening balances"] || [])
    o.Account = map[o.Account] ?? o.Account;
  const rewrite = (v) => {
    if (typeof v === "string") {
      const m = /^(\S+) · /.exec(v);
      return m && map[m[1]] ? map[m[1]] + v.slice(m[1].length) : v;
    }
    if (Array.isArray(v)) return v.map(rewrite);
    if (v && typeof v === "object")
      return Object.fromEntries(
        Object.entries(v).map(([k, x]) => [k, rewrite(x)]),
      );
    return v;
  };
  for (const key of ["rows", "vouchers"])
    if (data[key]) data[key] = rewrite(data[key]);
  data.chartVersion = 2;
  return data;
}
