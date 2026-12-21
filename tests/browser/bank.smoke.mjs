import { appUrl, signIn } from "./url.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 940 } });
  p.setDefaultTimeout(3000);
  p.on("pageerror", console.error);
  await p.goto(appUrl("#banks"));
  await signIn(p);
  const btn = (name) => p.getByRole("button", { name, exact: true });
  const d = p.locator("dialog");
  const f = (label) => d.getByLabel(label, { exact: true });
  // Read until the screen catches up: a single read can run before the
  // last update renders when the machine is busy.
  async function settles(read, expected) {
    let last;
    for (let i = 0; i < 30; i++) {
      last = await read();
      if (expected instanceof RegExp ? expected.test(last) : last === expected)
        return;
      await p.waitForTimeout(100);
    }
    assert.fail("Expected " + expected + ", got " + JSON.stringify(last));
  }
  await btn("Add bank account").click();
  for (const [k, v] of Object.entries({
    "Bank code": "ABC",
    "Bank account name": "ABC USD",
    "Short name": "ABC",
    "Account title": "Demo Ltd",
    "Account number": "10004",
    "GL code": "10098",
    "Opening balance": "1000",
  }))
    await f(k).fill(v);
  await btn("Save bank account").click();
  await d.waitFor({ state: "hidden" });
  const row = p.locator("tbody tr").filter({ hasText: "Demo Ltd" }).first();
  assert.match(await row.innerText(), /1,000.00/);
  await btn("Interbank transfer").click();
  await f("Debit account").fill("Stanbic USD");
  await f("Debit account").press("Enter");
  await f("Debit amount").fill("10");
  await f("Credit account").fill("ABC USD");
  await f("Credit account").press("Enter");
  await f("Description").fill("Liquidity transfer");
  // The amount mask pads decimals once the field loses focus.
  await settles(() => f("Credit amount").inputValue(), "10.00");
  await f("Bank expense (optional) · USD").fill("2");
  await p.screenshot({ path: "/tmp/bankvoucher.png" });
  await btn("Save draft").click();
  assert.match(await row.innerText(), /1,000.00/);
  await p.reload();
  await p
    .getByText("Bank · Stanbic USD / Bank · ABC USD", { exact: true })
    .first()
    .click();
  await btn("Post transfer").click();
  await d.waitFor({ state: "hidden" });
  await settles(() => row.innerText(), /988\.00/);
  assert.match(
    await p
      .locator("tbody tr")
      .filter({ hasText: "Stanbic USD" })
      .first()
      .innerText(),
    /10\.00/,
  );
  await p.reload();
  await p.screenshot({ path: "/tmp/banklist.png" });
  await p.setViewportSize({ width: 390, height: 844 });
  await btn("Add bank account").click();
  assert(await d.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await btn("Close").click();
  await btn("Interbank transfer").click();
  assert(await d.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await btn("Cancel").click();
  await p
    .getByText("Bank · Stanbic USD / Bank · ABC USD", { exact: true })
    .first()
    .click();
  assert.equal(await btn("Post transfer").count(), 0);
  assert(await d.evaluate((el) => el.scrollWidth <= el.clientWidth));
} finally {
  await browser.close();
}
