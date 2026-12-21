import { appUrl, signIn } from "./url.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 940 } });
  p.setDefaultTimeout(12000);
  p.on("pageerror", console.error);
  p.on("requestfailed", (r) => console.log(r.url(), r.failure()));
  await p.goto(appUrl("#beneficiaries"));
  await signIn(p);
  const btn = (name) => p.getByRole("button", { name, exact: true });
  await btn("Add beneficiary").click();
  const d = p.locator("dialog");
  const field = (name) => d.getByLabel(name, { exact: true });
  const query = field("Search SWIFT/BIC or bank name");
  assert.equal(await d.locator(".bic-match").count(), 0);
  await d
    .getByRole("combobox", { name: "Company" })
    .selectOption("Atlas Motors");
  for (const [code, address] of [
    ["BOTKJPJTXXX", "MARUNOUCHI"],
    ["BKCHCNBJ110", "CHAO YANG"],
    ["HSBCHKHHHKH", "CENTRAL"],
    ["EBILAEAD", "BANIYAS"],
  ]) {
    await query.fill(code);
    const item = d.locator(".bic-match").first();
    await item.filter({ hasText: address }).waitFor();
    if (code.startsWith("BOTK"))
      await p.screenshot({ path: "/tmp/bic-options.png" });
    await item.click();
    assert(
      (await field("Bank address (optional)").inputValue()).includes(address),
    );
    assert.equal(
      await d.getByRole("combobox", { name: "Account currency" }).inputValue(),
      "",
    );
    assert.equal(await field("Country code").inputValue(), code.slice(4, 6));
    if (code !== "EBILAEAD") await btn("Change bank").click();
  }
  await d
    .getByRole("combobox", { name: "Account currency" })
    .selectOption("AED");
  await field("Beneficiary name").fill("Dubai Demo");
  await field("Account number").fill("123456");
  await field("Beneficiary address").fill("Dubai");
  await p.screenshot({ path: "/tmp/bic-selected.png" });
  await btn("Save beneficiary").click();
  await p.reload();
  await p.getByText("Dubai Demo", { exact: true }).waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await btn("Add beneficiary").click();
  await p.route("https://bicswiftcode.com/**", (r) => r.abort());
  await query.fill("BOTKJPJTOSA");
  await d
    .locator(".bic-match")
    .filter({ hasText: "Offline directory" })
    .first()
    .click();
  assert.equal(await field("City").inputValue(), "OSAKA");
  assert(await d.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await query.fill("XYZ");
  assert.equal(await field("Bank name").count(), 0);
} finally {
  await browser.close();
}
