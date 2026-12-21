export const appUrl = (hash = "") =>
  new URL(hash, process.env.URL || "http://localhost:5174/").href;

// Sign in through the login form as the demo administrator.
export async function signIn(
  p,
  username = "mustafa@example.org",
  password = "Delta@2026",
) {
  await p.getByLabel("Email or username").fill(username);
  await p
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(password);
  await p.getByRole("button", { name: "Sign in" }).click();
  await p.waitForSelector(".app h1");
}
