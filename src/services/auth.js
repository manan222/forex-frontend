import { dateKey } from "../staticData/data.js";
import { roleNames } from "../commonFunctions/access.js";
import {
  API_SESSION_KEY as API_KEY,
  ApiError,
  clearToken,
  currentToken,
  readToken,
  storeToken,
} from "./api.js";
import { getRole, signInRequest, signOutRequest } from "./deltaApi.js";
import { asList, sessionUser, usableFunctions } from "./mappers.js";

// Demo sign-in against the users stored in this browser. Each user keeps a
// salted SHA-256 hash, never the password itself. This is only a demo gate:
// anyone with access to the browser can edit local storage. In production,
// replace signIn with the server's session endpoint (for example
// POST /api/session), keep the session in an HttpOnly cookie, hash passwords
// with a slow algorithm such as Argon2 on the server, lock out repeated
// failures and enforce roles on every request.
const KEY = "delta-session";

// Synchronous SHA-256 so hashing also works where crypto.subtle is missing
// (plain http on a LAN address).
const K = Uint32Array.from(
  "428a2f98 71374491 b5c0fbcf e9b5dba5 3956c25b 59f111f1 923f82a4 ab1c5ed5 d807aa98 12835b01 243185be 550c7dc3 72be5d74 80deb1fe 9bdc06a7 c19bf174 e49b69c1 efbe4786 0fc19dc6 240ca1cc 2de92c6f 4a7484aa 5cb0a9dc 76f988da 983e5152 a831c66d b00327c8 bf597fc7 c6e00bf3 d5a79147 06ca6351 14292967 27b70a85 2e1b2138 4d2c6dfc 53380d13 650a7354 766a0abb 81c2c92e 92722c85 a2bfe8a1 a81a664b c24b8b70 c76c51a3 d192e819 d6990624 f40e3585 106aa070 19a4c116 1e376c08 2748774c 34b0bcb5 391c0cb3 4ed8aa4a 5b9cca4f 682e6ff3 748f82ee 78a5636f 84c87814 8cc70208 90befffa a4506ceb bef9a3f7 c67178f2"
    .split(" ")
    .map((h) => parseInt(h, 16)),
);
export function sha256(text) {
  const bytes = new TextEncoder().encode(text);
  const length = ((bytes.length + 9 + 63) >> 6) << 6;
  const data = new Uint8Array(length);
  data.set(bytes);
  data[bytes.length] = 0x80;
  const view = new DataView(data.buffer);
  view.setUint32(length - 4, bytes.length * 8);
  view.setUint32(length - 8, Math.floor(bytes.length / 0x20000000));
  const h = Uint32Array.from([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 =
        (hh +
          (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) +
          ((e & f) ^ (~e & g)) +
          K[i] +
          w[i]) >>>
        0;
      const t2 =
        ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) +
          ((a & b) ^ (a & c) ^ (b & c))) >>>
        0;
      [hh, g, f, e, d, c, b, a] = [
        g,
        f,
        e,
        (d + t1) >>> 0,
        c,
        b,
        a,
        (t1 + t2) >>> 0,
      ];
    }
    [a, b, c, d, e, f, g, hh].forEach((x, i) => (h[i] = (h[i] + x) >>> 0));
  }
  return [...h].map((x) => x.toString(16).padStart(8, "0")).join("");
}

export const passwordHash = (salt, password) => sha256(salt + ":" + password);

// Returns the fields to store on a user record for a new password.
export function setPassword(password) {
  const salt = [...crypto.getRandomValues(new Uint8Array(16))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return { passwordSalt: salt, passwordHash: passwordHash(salt, password) };
}
// The same fields for a user of this browser who changes their own password.
export function changedPassword(user, current, next) {
  if (passwordHash(user.passwordSalt, current) !== user.passwordHash)
    throw Error("The current password is incorrect.");
  return setPassword(next);
}
export const passwordRule = (password) =>
  password.length >= 8 ? "" : "Password must be at least 8 characters.";

// Local time as HH:MM for login timing.
export const clock = (d = new Date()) =>
  String(d.getHours()).padStart(2, "0") +
  ":" +
  String(d.getMinutes()).padStart(2, "0");

// Demo login timing: a restricted user may sign in only between the start and
// end times. An end before the start spans midnight. The server must enforce this.
export function withinHours(user, now = clock()) {
  if (!user?.RestrictLogin || !user.StartTime || !user.EndTime) return true;
  const { StartTime: a, EndTime: b } = user;
  return a <= b ? now >= a && now < b : now >= a || now < b;
}

export function canSignIn(user, today = dateKey(), now = clock()) {
  return (
    !!user &&
    user.Status === "Active" &&
    (!user.From || user.From <= today) &&
    (!user.Until || user.Until >= today) &&
    roleNames(user).length > 0 &&
    withinHours(user, now)
  );
}

function localSignIn(data, login, password) {
  const name = login.trim().toLowerCase();
  if (!name || !password)
    throw Error("Enter your email or username and password.");
  const user = data.Users.find(
    (u) => u.Username.toLowerCase() === name || u.Email?.toLowerCase() === name,
  );
  // One message for unknown users and wrong passwords, so accounts can't be probed.
  if (
    !user?.passwordHash ||
    passwordHash(user.passwordSalt, password) !== user.passwordHash
  )
    throw Error("Email, username or password is incorrect.");
  if (!canSignIn(user))
    // `verified`: the password matched, so this reason is safe to show.
    throw Object.assign(
      Error(
        "This account is inactive, outside its access dates or login hours, or has no active role. Contact an administrator.",
      ),
      { verified: true },
    );
  sessionStorage.setItem(KEY, user.Username);
  sessionStorage.removeItem(API_KEY);
  localStorage.removeItem(API_KEY);
  localStorage.removeItem(KEY);
  clearToken();
  return user.Username;
}

function storeApiSession(user) {
  localStorage.setItem(KEY, user.Username);
  // `hasToken`: without its token this session is no longer valid.
  localStorage.setItem(
    API_KEY,
    JSON.stringify({ ...user, hasToken: !!currentToken() }),
  );
  sessionStorage.removeItem(KEY);
  sessionStorage.removeItem(API_KEY);
}

export function currentApiUser() {
  try {
    return JSON.parse(
      localStorage.getItem(API_KEY) ||
        sessionStorage.getItem(API_KEY) ||
        "null",
    );
  } catch {
    return null;
  }
}

export function isApiSession() {
  return !!currentApiUser() || !!currentToken();
}

export function dropApiSession() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(API_KEY);
  sessionStorage.removeItem(KEY);
  sessionStorage.removeItem(API_KEY);
  clearToken();
}

// Whether a JWT is past its expiry, with a minute for clock differences.
// A token that cannot be read is left for the server to judge.
function tokenExpired(token) {
  try {
    const body = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(body));
    return Number.isFinite(exp) && exp * 1000 + 60000 < Date.now();
  } catch {
    return false;
  }
}

// Remove a stored server session that no longer counts as signed in: its token
// expired or is gone, or only part of it is left. Runs before the app opens.
export function dropStaleSession() {
  const user = currentApiUser(),
    token = currentToken();
  const stale = user
    ? token
      ? tokenExpired(token)
      : user.hasToken
    : // Only server sessions use local storage for these.
      !!(token || localStorage.getItem(KEY));
  if (stale) dropApiSession();
}

function named(raw) {
  return !!(raw && (raw.userName || raw.username || raw.email || raw.Username));
}

function roleRows(raw) {
  if (!raw || typeof raw !== "object") return null;
  const list =
    asList(raw.roles) ||
    asList(raw.Roles) ||
    asList(raw.appUserLine) ||
    asList(raw.userRoles) ||
    asList(raw.userRole) ||
    asList(raw.assignedRoles);
  return list?.length ? list : null;
}

function findRoles(raw, depth = 0) {
  if (!raw || typeof raw !== "object" || depth > 4) return null;
  const direct = roleRows(raw);
  if (direct) return direct;
  for (const key of [
    "user",
    "currentUser",
    "appUser",
    "result",
    "data",
    "value",
  ]) {
    const nested = findRoles(raw[key], depth + 1);
    if (nested) return nested;
  }
  return null;
}

function loginUser(raw) {
  if (!raw || typeof raw !== "object") return {};
  let user = raw;
  if (!(named(raw) || roleRows(raw))) {
    for (const key of ["user", "currentUser", "appUser", "result", "data"]) {
      const nested = raw[key];
      if (nested && typeof nested === "object" && !Array.isArray(nested)) {
        user = loginUser(nested);
        break;
      }
    }
  }
  const roles = findRoles(raw) || roleRows(user);
  return roles ? { ...user, roles } : user;
}

// Sign-in may put reportsCount on the answer or on the nested user.
function reportCountIn(raw, depth = 0) {
  if (!raw || typeof raw !== "object" || depth > 4) return undefined;
  const value =
    raw.reportsCount ??
    raw.ReportsCount ??
    raw.totalReportCount ??
    raw.TotalReportCount;
  if (value !== undefined && value !== null && value !== "") {
    const count = Number(value);
    if (Number.isFinite(count)) return count;
  }
  for (const key of ["user", "currentUser", "appUser", "result", "data"]) {
    const nested = reportCountIn(raw[key], depth + 1);
    if (nested !== undefined) return nested;
  }
  return undefined;
}

// Login may return roles without their screens. Read the missing ones so the
// menu can be built, then store the completed profile.
async function withRoleFunctions(user) {
  const roles = await Promise.all(
    (user.Roles || []).map(async (role) => {
      if (usableFunctions(role.Functions).length || !role.roleId) return role;
      try {
        const remote = await getRole(role.roleId);
        const forms = remote.Forms || [];
        return {
          ...role,
          Role: role.Role || remote.Name,
          application: role.application || remote.Application,
          Functions: usableFunctions(forms).length
            ? forms
            : usableFunctions(role.Functions).length
              ? role.Functions
              : forms.length
                ? forms.map((row) => ({
                    ...row,
                    Status: "Active",
                    Rights: row.Rights?.length ? row.Rights : ["View"],
                  }))
                : role.Functions || [],
          Reports: role.Reports?.length ? role.Reports : remote.Reports || [],
        };
      } catch (err) {
        // An expired session was just cleared: do not store it again below.
        if (err.status === 401) throw err;
        return role;
      }
    }),
  );
  const next = { ...user, Roles: roles };
  storeApiSession(next);
  return next;
}

function apiProfile(signedIn, login, data) {
  const raw = loginUser(signedIn);
  const user = sessionUser(
    named(raw)
      ? raw
      : { ...raw, userName: raw.userName || raw.username || login.trim() },
    data,
  );
  if (!user.Username) user.Username = login.trim();
  if (!user["First name"]) user["First name"] = user.Username;
  if (!user["Last name"]) user["Last name"] = "";
  const count = reportCountIn(signedIn);
  if (count !== undefined) user.reportsCount = count;
  storeApiSession(user);
  return user;
}

export async function restoreSession() {
  const user = currentApiUser();
  if (!user?.Username) return null;
  try {
    return await withRoleFunctions(user);
  } catch (err) {
    if (err.status === 401) return null;
    throw err;
  }
}

export async function signIn(data, login, password) {
  const name = login.trim();
  if (!name || !password)
    throw Error("Enter your email or username and password.");
  let signedIn;
  try {
    signedIn = await signInRequest(name, password);
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    // The demo account still works when the API rejects or cannot serve it.
    if (![0, 400, 401].includes(err.status) && err.status < 500) throw err;
    try {
      return localSignIn(data, login, password);
    } catch (local) {
      // Report the API failure (offline, CORS, 500 …), not the demo lookup.
      throw local.verified ? local : err;
    }
  }
  const token = readToken(signedIn);
  if (token) storeToken(token);
  const user = await withRoleFunctions(apiProfile(signedIn, name, data));
  return user.Username;
}

export function currentSession() {
  return localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || "";
}

export async function signOut() {
  try {
    // Tell the server first: the request needs the token dropped below.
    if (isApiSession()) await signOutRequest();
  } catch {
    // Signing out of this browser must work even when the server is down.
  } finally {
    dropApiSession();
  }
}
