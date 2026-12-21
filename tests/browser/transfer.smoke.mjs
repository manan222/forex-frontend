import { appUrl, signIn } from "./url.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { dateKey } from "../../src/demo/data.js";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 930 } });
  p.setDefaultTimeout(3500);
  p.on("pageerror", console.error);
  await p.goto(appUrl(""));
  await signIn(p);
  const btn = (name) => p.getByRole("button", { name, exact: true });
  const form = p.locator("dialog");
  const field = (name) =>
    name === "Account type" || name.endsWith("currency")
      ? form.getByRole("combobox", { name, exact: true })
      : form.getByLabel(name, { exact: true });
  const enter = () => p.keyboard.press("Enter");
  const focused = async (name) => {
    await field(name).and(p.locator(":focus")).waitFor();
  };
  await btn("Create company account").click();
  for (const [k, v] of Object.entries({
    "Account name": "Kampala Demo",
    Address: "Kampala",
    "Customer name": "Example",

    "Mobile number": "1234567",
  }))
    await field(k).fill(v);
  await field("Account type").selectOption("Company");
  await form.getByRole("combobox", { name: "Country" }).selectOption("Uganda");
  await btn("AED").click();
  await btn("Create account").click();
  await form.waitFor({ state: "hidden" });
  for (const width of [1360, 390]) {
    await p.setViewportSize({ width, height: 900 });
    await p.screenshot({ path: "/tmp/home" + width + ".png" });
    await btn("New transfer").click();
    await focused("Debit account");
    await p.keyboard.type("Kampala Demo");
    await enter();
    await focused("Debit currency");
    await enter();
    await focused("Debit amount");
    await p.keyboard.type("3672.50");
    await enter();
    await focused("Debit rate");
    await p.keyboard.type("3.6725");
    await enter();
    await focused("Credit account");
    await p.keyboard.type("Atlas");
    await enter();
    await focused("Credit currency");
    await enter();
    await focused("Credit amount");
    await p.keyboard.type("990");
    assert(await btn("Post transfer").isDisabled());
    await field("Credit amount").fill("1000");
    await enter();
    await focused("Narration (optional)");
    await p.keyboard.type("Demo AED collection");
    await enter();
    await btn("Post transfer").and(p.locator(":focus")).waitFor();
    assert(await form.evaluate((d) => d.scrollWidth <= d.clientWidth));
    await p.screenshot({ path: "/tmp/transfer" + width + ".png" });
    await btn("Add debit line").click();
    assert(await btn("Post transfer").isDisabled());
    await focused("Debit 2 account");
    await p.keyboard.type("Stanbic USD");
    await enter();
    await focused("Debit 2 currency");
    await field("Debit 2 amount").fill("25");
    await btn("Add credit line").click();
    await focused("Credit 2 account");
    await p.keyboard.type("Absa USD");
    await enter();
    await focused("Credit 2 currency");
    await field("Credit 2 amount").fill("24.99");
    assert(await btn("Post transfer").isDisabled());
    assert.equal(
      await form.locator(".transfer-summary b").last().innerText(),
      "0.01",
    );
    await field("Credit 2 amount").fill("25");
    await btn("Add credit line").click();
    assert(await btn("Post transfer").isDisabled());
    await btn("Remove credit line 3").click();
    assert(await btn("Post transfer").isEnabled());
    assert(await form.evaluate((d) => d.scrollWidth <= d.clientWidth));
    await btn("Post transfer").click();
    await form.waitFor({ state: "hidden" });
    await p.reload();
    await p.goto(appUrl("#transfers"));
    await p
      .getByText(/Kampala Demo.*Atlas/)
      .first()
      .click();
    assert.equal(await field("Debit amount").inputValue(), "3,672.50");
    assert.equal(await field("Credit 2 amount").inputValue(), "25.00");
    assert.equal(await form.locator(".transfer-line").count(), 4);
    assert.deepEqual(
      await form.locator(".transfer-summary b").allInnerTexts(),
      ["1,025.00", "1,025.00", "0.00"],
    );
    assert.equal(await btn("Add debit line").count(), 0);
    await btn("Close").click();
    await p.goto(appUrl(""));
  }
} finally {
  await browser.close();
}
