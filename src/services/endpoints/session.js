import { apiPost } from "../api.js";

export async function signInRequest(username, password) {
  return apiPost("Login/SignIn", { username, password });
}

export async function signOutRequest() {
  try {
    await apiPost("Login/SignOut", {}, undefined, { timeout: 5000 });
  } catch (err) {
    if (err.status !== 401) throw err;
  }
}
