import { appUrl, signIn } from "./url.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 930 } });
  p.setDefaultTimeout(3500);
  p.on("pageerror", console.error);
  await p.goto(appUrl("#companies"));
  await signIn(p);
  const btn = (name) => p.getByRole("button", { name, exact: true });
  const d = p.locator("dialog");
  const check = async () =>
    assert(await d.evaluate((e) => e.scrollWidth <= e.clientWidth));
  for (const mobile of [false, true]) {
    if (mobile) await p.setViewportSize({ width: 390, height: 844 });
    const name = mobile ? "Alex Demo" : "Delta Cruise Limited";
    await btn("Create company account").click();
    await d
      .getByRole("combobox", { name: "Account type" })
      .selectOption(mobile ? "Individual" : "Company");
    for (const [k, v] of Object.entries({
      "Account name": name,
      "Customer name": "Alex Demo",
      "Mobile number": "+256 700 000 000",
      Address: "Kampala",
    }))
      await d.getByLabel(k, { exact: true }).fill(v);
    // Country comes from the Country list of values.
    await d.getByRole("combobox", { name: "Country" }).selectOption("Uganda");
    await btn("Create account").click();
    await d.getByRole("alert").waitFor();
    await btn("USD").click();
    if (!mobile) {
      await btn("AED").click();
      await d
        .locator("input[type=file]")
        .setInputFiles("output/pdf/Delta-client-statement.pdf");
    }
    await check();
    await p.screenshot({ path: "/tmp/coform" + mobile + ".png" });
    await btn(mobile ? "Create account" : "Create 2 accounts").click();
    await d.waitFor({ state: "hidden" });
    await p.reload();
    await p.getByText("(USD) " + name, { exact: true }).waitFor();
    await p.screenshot({ path: "/tmp/colist" + mobile + ".png" });
    if (!mobile) {
      await p.getByText("(AED) " + name, { exact: true }).waitFor();
      const download = p.waitForEvent("download");
      await btn("Download PDF for " + name).click();
      assert(
        fs
          .readFileSync(await (await download).path())
          .equals(fs.readFileSync("output/pdf/Delta-client-statement.pdf")),
      );
    }
    await btn("Edit account").first().click();
    await d.getByRole("heading", { name: "Edit Company Account" }).waitFor();
    await d.getByLabel("Add currency").selectOption("CAD");
    await btn("Edit account").click();
    await p.getByText("(CAD) " + name, { exact: true }).waitFor();
  }
  await p.setViewportSize({ width: 1360, height: 930 });
  await p.goto(appUrl("#transfers"));
  await btn("New transfer").click();
  for (const [side, code] of [
    ["Debit", "AED"],
    ["Credit", "USD"],
  ]) {
    await d.getByLabel(side + " account").fill("Delta Cruise");
    await d
      .getByRole("listbox")
      .getByRole("option", { name: new RegExp(code) })
      .click();
    assert.equal(
      await d.getByRole("combobox", { name: side + " currency" }).inputValue(),
      code,
    );
    await d.getByLabel(side + " amount").fill(code === "USD" ? "100" : "367");
  }
  await d.getByLabel("Debit rate").fill("3.67");
  await btn("Post transfer").click();
  await p.goto(appUrl("#companies"));
  await p.getByText("AED 367.00 Dr", { exact: true }).waitFor();
  await p.getByText("USD 100.00 Cr", { exact: true }).waitFor();
} finally {
  await browser.close();
}
