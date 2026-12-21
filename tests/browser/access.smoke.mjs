import { appUrl, signIn } from "./url.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";

// Roles with Forms and Reports tabs, the form register and the five-level chart.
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
    await signIn(p);
    const nav = p.locator("nav").first();
    const go = async (name) => {
      if (viewport.width < 851)
        await p.getByRole("button", { name: "Toggle navigation" }).click();
      await nav.getByRole("button", { name, exact: true }).click();
    };

    // Role: application filters the registered forms and reports.
    await go("Roles");
    await p.getByRole("button", { name: "Add role" }).click();
    const form = p.locator("dialog");
    const role = "Clerk " + viewport.width;
    await form.getByLabel("Role name").fill(role);
    await form.getByLabel("Application").selectOption("Workspace");
    await form.getByRole("button", { name: "Add form" }).click();
    const options = await form
      .getByLabel("Form for row 1")
      .locator("option")
      .allInnerTexts();
    assert.ok(options.includes("Payments"));
    assert.ok(!options.includes("Banks"));
    await form.getByLabel("Form for row 1").selectOption("Payments");
    // Any right also grants View; removing View clears the row.
    await form.getByLabel("Payments Create").check();
    assert.ok(await form.getByLabel("Payments View").isChecked());
    await form.getByLabel("Payments View").uncheck();
    assert.ok(!(await form.getByLabel("Payments Create").isChecked()));
    await form.getByRole("button", { name: "Save role" }).click();
    await form
      .getByRole("alert")
      .filter({ hasText: "at least one active form" })
      .waitFor();
    // Switching application drops forms registered elsewhere.
    await form.getByLabel("Application").selectOption("Management");
    await form.getByRole("status").filter({ hasText: "removed" }).waitFor();
    await form.getByRole("button", { name: "Add all forms" }).click();
    await form.getByLabel("Banks Edit").check();
    await form.getByRole("tab", { name: /Reports/ }).click();
    await form.getByRole("button", { name: "Add report" }).click();
    await form.getByLabel("Report for row 1").selectOption("Trial balance");
    await form.getByLabel("Trial balance display name").fill("TB summary");
    // Keyboard: arrow keys move between tabs.
    await form.getByRole("tab", { name: /Reports/ }).focus();
    await p.keyboard.press("ArrowLeft");
    assert.equal(
      await form
        .getByRole("tab", { name: /Forms/ })
        .getAttribute("aria-selected"),
      "true",
    );
    await p.screenshot({ path: `/tmp/df-role-${viewport.width}.png` });
    await form.getByRole("button", { name: "Save role" }).click();
    const row = p.locator("tbody tr").filter({ hasText: role });
    assert.match(await row.innerText(), /Management/);
    // Seeded sysadmin roles open read-only.
    await p
      .locator("tbody tr")
      .filter({ hasText: "Workspace Sysadmin" })
      .getByRole("button", { name: "View" })
      .click();
    assert.equal(
      await form.getByRole("button", { name: "Save role" }).count(),
      0,
    );
    await form.getByRole("button", { name: "Close" }).last().click();

    // Register: admin screens cannot be deactivated.
    await go("Registered forms");
    await p
      .locator("tbody tr")
      .filter({ hasText: "Roles" })
      .first()
      .getByRole("button", { name: "Edit" })
      .click();
    await form.getByLabel("Status").selectOption("Inactive");
    await form.getByRole("button", { name: "Save changes" }).click();
    await form
      .getByRole("alert")
      .filter({ hasText: "Keep Roles active" })
      .waitFor();
    await form.getByRole("button", { name: "Cancel" }).click();

    // Register filters, and a prompt renames the menu item.
    await p.getByLabel("Filter by form type").selectOption("Report");
    assert.equal(await p.locator(".register-grid tbody tr").count(), 7);
    await p.getByRole("button", { name: "Clear filters" }).click();
    await p.getByLabel("Filter by form name").fill("Banks");
    await p.getByRole("button", { name: "Edit Banks" }).click();
    assert.equal(
      await form.getByLabel("Trans type").inputValue(),
      "Bank transfer",
    );
    await form.getByLabel("Prompt").fill("Bank accounts");
    await form.getByLabel("Linked").selectOption("Yes");
    await form.getByRole("button", { name: "Save changes" }).click();
    assert.match(
      await p.locator(".register-grid tbody tr").innerText(),
      /Bank accounts[\s\S]*Yes/,
    );
    if (viewport.width < 851)
      await p.getByRole("button", { name: "Toggle navigation" }).click();
    await nav.getByRole("button", { name: "Bank accounts" }).waitFor();
    if (viewport.width < 851) await p.keyboard.press("Escape");
    await p.screenshot({ path: `/tmp/df-register-${viewport.width}.png` });

    // Chart of accounts: select down the levels and add a level 5 account.
    await go("Chart of accounts");
    await p.getByRole("button", { name: "Assets", exact: true }).click();
    await p.getByText("Under 3 · Assets").waitFor();
    await p
      .getByRole("button", { name: "Open level 5 accounts under Cash" })
      .click();
    const five = p.locator("dialog");
    await five.getByRole("button", { name: "Add record" }).click();
    await five.getByLabel("Level 5 account name").fill("Cash on hand");
    await five.getByRole("button", { name: "Save account" }).click();
    await five.getByRole("alert").filter({ hasText: "already used" }).waitFor();
    await five.getByLabel("Level 5 account name").fill("Petty cash");
    await p.keyboard.press("Enter");
    await five.getByText("3-10-01-01-0002").waitFor();
    await five.getByLabel("Filter level 5 by name").fill("petty");
    assert.equal(await five.locator("tbody tr").count(), 1);
    await p.screenshot({ path: `/tmp/df-coa-${viewport.width}.png` });
    await five.getByRole("button", { name: "Close" }).last().click();
    // Level 2 edit renames in place and keeps the code.
    await p.getByRole("button", { name: "Edit Current assets" }).click();
    await p.getByLabel("Level 2 account name").fill("Current assets (CA)");
    await p.keyboard.press("Enter");
    await p
      .getByRole("button", { name: "Current assets (CA)", exact: true })
      .waitFor();
    // The new account is offered for postings.
    const stored = await p.evaluate(() =>
      JSON.parse(localStorage.getItem("delta-v1"))["Chart of accounts"].find(
        (a) => a.Name === "Petty cash",
      ),
    );
    assert.equal(stored.Level, 5);
    assert.equal(stored.Nature, "Assets");
    // Lists of values: add a payment mode, protect system values.
    await go("Lists of values");
    await p.getByRole("button", { name: "Payment mode", exact: true }).click();
    await p.getByRole("button", { name: "Add value" }).click();
    await p.getByLabel("Payment mode value").fill("cheque");
    await p.keyboard.press("Enter");
    await p.getByRole("alert").filter({ hasText: "already in" }).waitFor();
    await p.getByLabel("Payment mode value").fill("Mobile money");
    await p.keyboard.press("Enter");
    await p.getByRole("cell", { name: "Mobile money", exact: true }).waitFor();
    // A code is suggested from the description and can be changed.
    assert.equal(
      await p
        .locator("tr")
        .filter({ hasText: "Mobile money" })
        .locator("td.code")
        .innerText(),
      "MOBI",
    );
    await p.getByRole("button", { name: "Edit Mobile money" }).click();
    await p.getByLabel("Payment mode code").fill("mm");
    await p.keyboard.press("Enter");
    await p.getByRole("cell", { name: "MM", exact: true }).waitFor();
    await p.getByRole("button", { name: "Move Mobile money up" }).click();
    await p.getByRole("button", { name: "Edit Cash" }).click();
    assert.ok(
      (await p.getByLabel("Payment mode value").getAttribute("readonly")) !==
        null,
    );
    await p.getByRole("button", { name: "Cancel edit" }).click();
    await p.screenshot({ path: `/tmp/df-lov-${viewport.width}.png` });
    const modes = await p.evaluate(() =>
      JSON.parse(localStorage.getItem("delta-v1"))
        ["Lists of values"].filter((x) => x.List === "Payment mode")
        .sort((a, b) => a.Order - b.Order)
        .map((x) => x.Value),
    );
    assert.deepEqual(modes, ["Cash", "Cheque", "Mobile money", "Credit"]);

    // Expenses and loan receipts have their own menu items.
    await go("Loan receipts");
    const types = await p.locator(".records tbody tr").allInnerTexts();
    assert.ok(
      types.length > 0 && types.every((t) => t.includes("Loan receipt")),
    );
    await go("Expenses");
    await p.getByRole("button", { name: "New expense" }).click();
    // No single expense account: the amount is the total of the lines.
    assert.equal(await form.getByLabel("Expense account").count(), 0);
    const accounts = form.getByRole("combobox", { name: "Account" });
    const amounts = form.getByRole("textbox", { name: /Amount · USD/ });
    await accounts.nth(0).selectOption({ index: 1 });
    await amounts.nth(0).fill("10");
    await form.getByRole("button", { name: "Add line" }).click();
    await accounts.nth(1).selectOption({ index: 2 });
    await amounts.nth(1).fill("15");
    // Ex. rate sits beside the summed amount; USD needs no conversion.
    assert.equal(
      await form.getByLabel("Ex. rate · USD per USD").inputValue(),
      "1",
    );
    const total = form.getByLabel("Amount", { exact: true });
    assert.equal(await total.inputValue(), "25.00");
    assert.ok((await total.getAttribute("readonly")) !== null);
    await form.getByRole("button", { name: "Remove line" }).nth(1).click();
    assert.equal(await total.inputValue(), "10.00");
    // A foreign currency asks for its rate per USD.
    await form.getByLabel("Currency").selectOption("UGX");
    await form.getByLabel("Ex. rate · UGX per USD").fill("3700");
    await p.screenshot({ path: `/tmp/df-expense-${viewport.width}.png` });
    await form.getByRole("button", { name: "Close" }).first().click();

    // Amount mask: thousands group as you type, decimals stop at two.
    await go("Opening balances");
    await p.getByRole("button", { name: "Add record" }).click();
    const debit = form.getByLabel("Debit");
    await debit.pressSequentially("1234567.891");
    assert.equal(await debit.inputValue(), "1,234,567.89");
    // Typing in the middle keeps the caret after the same digit.
    await debit.press("Home");
    await debit.press("ArrowRight");
    await debit.pressSequentially("9");
    assert.equal(await debit.inputValue(), "19,234,567.89");
    await form.getByLabel("Credit").fill("5");
    await form.getByLabel("Credit").blur();
    assert.equal(await form.getByLabel("Credit").inputValue(), "5.00");
    await form.getByRole("button", { name: "Cancel" }).click();
    await p.close();
  }
  console.log("Roles, form register and chart of accounts checks passed");
} finally {
  await browser.close();
}
