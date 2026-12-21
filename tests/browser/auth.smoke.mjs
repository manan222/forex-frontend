import { appUrl, signIn } from "./url.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch();
try {
  for (const viewport of [
    { width: 1360, height: 930 },
    { width: 390, height: 844 },
  ]) {
    const p = await browser.newPage({ viewport });
    p.setDefaultTimeout(4000);
    p.on("pageerror", (err) => {
      throw err;
    });
    await p.goto(appUrl(""));

    // Sign-in: required markers, inline validation and rejected usernames.
    await p.getByRole("heading", { name: "Sign in" }).waitFor();
    assert.equal(await p.locator(".login .req").count(), 2);
    await p.getByRole("button", { name: "Sign in" }).click();
    const username = p.getByLabel("Email or username");
    assert.equal(await username.getAttribute("aria-invalid"), "true");
    assert.ok(await username.evaluate((el) => el === document.activeElement));
    assert.match(
      await p.locator("label[data-error]").first().getAttribute("data-error"),
      /Email or username is required/,
    );
    await username.fill("mustafa@example.org");
    assert.equal(await username.getAttribute("aria-invalid"), null);
    // Right account, wrong password.
    await p
      .getByRole("textbox", { name: "Password", exact: true })
      .fill("Delta@2025");
    await p.getByRole("button", { name: "Sign in" }).click();
    await p
      .getByRole("alert")
      .filter({ hasText: "Email, username or password is incorrect" })
      .waitFor();
    assert.equal(await p.locator(".login .hint").count(), 0);
    await signIn(p);
    await p.screenshot({ path: `/tmp/df-auth-${viewport.width}.png` });

    // A reload keeps the session; signing out returns to the form.
    await p.reload();
    await p.waitForSelector(".app h1");

    // Transactions: paged list.
    await p.goto(appUrl("#approvals"));
    await p.evaluate(() => (location.hash = ""));
    const nav = p.locator("nav").first();
    if (viewport.width < 851)
      await p.getByRole("button", { name: "Toggle navigation" }).click();
    await nav.getByRole("button", { name: "Transactions" }).click();
    const pager = p.getByRole("navigation", { name: "Pages of transactions" });
    await pager.waitFor();
    assert.equal(await p.locator(".records tbody tr").count(), 25);
    assert.match(await pager.innerText(), /1–25 of/);
    await pager.getByRole("button", { name: "Next page" }).click();
    assert.match(await pager.innerText(), /26–50 of/);
    await pager.getByLabel("Rows").selectOption("10");
    assert.equal(await p.locator(".records tbody tr").count(), 10);
    assert.match(await pager.innerText(), /1–10 of/);
    await p.getByPlaceholder("Search transactions…").fill("TT payment");
    assert.equal(
      await pager
        .getByRole("button", { name: "Page 1" })
        .getAttribute("aria-current"),
      "page",
    );

    // Users: header, User information tab and a Roles assigned grid.
    if (viewport.width < 851)
      await p.getByRole("button", { name: "Toggle navigation" }).click();
    await nav.getByRole("button", { name: "Users" }).click();
    await p.getByRole("button", { name: "Add user" }).click();
    const form = p.locator("dialog");
    const user = "qa" + viewport.width;
    assert.ok((await form.locator(".req").count()) >= 8);
    await form.getByRole("button", { name: "Save user" }).click();
    assert.equal(
      await form.getByLabel("Username").getAttribute("aria-invalid"),
      "true",
    );
    await form.getByLabel("Username").fill(user);
    const password = form.getByRole("textbox", {
      name: "Password",
      exact: true,
    });
    await password.fill("short");
    await form.getByRole("button", { name: "Save user" }).click();
    assert.equal(await password.getAttribute("aria-invalid"), "true");
    await password.fill("Quality#2026");
    await form.getByLabel("Confirm password").fill("Quality#2025");
    await form.getByRole("button", { name: "Save user" }).click();
    assert.match(
      await form
        .getByLabel("Confirm password")
        .getAttribute("aria-description"),
      /do not match/,
    );
    await form.getByLabel("Confirm password").fill("Quality#2026");
    await form.getByLabel("From").fill("2020-01-01");
    // Missing details on the hidden tab: saving opens it and marks the field.
    await form.getByRole("tab", { name: /Roles assigned/ }).click();
    await form.getByRole("button", { name: "Save user" }).click();
    assert.equal(
      await form
        .getByRole("tab", { name: "User information" })
        .getAttribute("aria-selected"),
      "true",
    );
    await form.getByLabel("First name").fill("Quality");
    await form.getByLabel("Last name").fill("Check");
    await form.getByLabel("Email").fill("not-an-email");
    await form.getByLabel("Mobile").fill("0700000099");
    await form.getByRole("button", { name: "Save user" }).click();
    assert.match(
      await form
        .locator("label[data-error]")
        .first()
        .getAttribute("data-error"),
      /valid email/,
    );
    await form.getByLabel("Email").fill("qa@example.org");
    await form.getByRole("button", { name: "Save user" }).click();
    // No role yet: the Roles assigned tab opens with an alert.
    await form
      .getByRole("alert")
      .filter({ hasText: "Assign at least one active role" })
      .waitFor();
    const rolesTab = form.getByRole("tab", { name: /Roles assigned/ });
    assert.equal(await rolesTab.getAttribute("aria-selected"), "true");
    for (const [i, role] of [
      "Management",
      "Payment & Receipt",
      "Approver",
    ].entries()) {
      await form.getByRole("button", { name: "Add role" }).click();
      await form.getByLabel("Role for row " + (i + 1)).selectOption(role);
    }
    // A role added by mistake can be removed before saving.
    await form.getByRole("button", { name: "Remove Approver" }).click();
    assert.match(await rolesTab.innerText(), /2/);
    await p.screenshot({ path: `/tmp/df-user-${viewport.width}.png` });
    await form.getByRole("button", { name: "Save user" }).click();
    const row = p.locator("tbody tr").filter({ hasText: user });
    assert.match(await row.innerText(), /Management[\s\S]*Payment & Receipt/);
    // Only a salted hash is stored.
    const stored = await p.evaluate(() => localStorage.getItem("delta-v1"));
    assert.ok(!stored.includes("Quality#2026"));

    // Revoke keeps the role as history.
    await row.getByRole("button", { name: "Edit" }).click();
    await form.getByRole("tab", { name: /Roles assigned/ }).click();
    await form
      .getByRole("button", { name: "Revoke Payment & Receipt" })
      .click();
    assert.match(
      await form
        .locator("tr")
        .filter({ hasText: "Payment & Receipt" })
        .innerText(),
      /Revoked/,
    );
    await form
      .getByRole("button", { name: "Restore Payment & Receipt" })
      .click();
    await form
      .getByRole("button", { name: "Revoke Payment & Receipt" })
      .click();
    await form.getByRole("button", { name: "Save user" }).click();
    assert.doesNotMatch(await row.innerText(), /Payment & Receipt/);

    // The new user signs in with only the active Management role.
    if (viewport.width < 851)
      await p.getByRole("button", { name: "Toggle navigation" }).click();
    await p.locator("button.profile").click();
    await p.getByRole("button", { name: "Sign out" }).click();
    await p.getByRole("heading", { name: "Sign in" }).waitFor();
    await signIn(p, user.toUpperCase(), "Quality#2026");
    assert.match(await p.locator("button.profile").innerText(), /Management/);
    // Read-only role: lands on its first screen and sees no admin pages.
    await p.getByRole("heading", { name: "Banks", level: 1 }).waitFor();
    if (viewport.width < 851)
      await p.getByRole("button", { name: "Toggle navigation" }).click();
    const links = await nav.locator(".navlist button").allInnerTexts();
    assert.ok(links.includes("Banks"));
    assert.ok(!links.some((t) => /Users|Payments|Dashboard/.test(t)));
    await p.close();
  }
  console.log("Sign-in, paging and roles checks passed");
} finally {
  await browser.close();
}
