import { ApiError, apiPost } from "../api.js";
import { messageFrom, messages } from "../apiErrors.js";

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

// The signed-in user's own password. The server checks the current one.
export async function changePassword({ userId, current, next, confirm }) {
  const answer = await apiPost("GenericList/ChangePassword", {
    userId,
    currentPassword: current,
    newPassword: next,
    confirmPassword: confirm,
    operatingUnit: "DF",
  });
  // Some answers report a refusal with status 200.
  if (answer?.success === false)
    throw new ApiError(messageFrom(answer, messages.badRequest), 400, answer);
}
