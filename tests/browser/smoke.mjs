import { appUrl, signIn } from "./url.mjs";
import { ago } from "../../src/demo/data.js";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1360, height: 930 } });
p.setDefaultTimeout(3000);
p.on("pageerror", (err) => console.error(err));
p.on("console", (msg) => {
  if (msg.type() === "error") console.log(msg.text());
});
await p.goto(appUrl(""));
await signIn(p);
const click = async (name) =>
  ((await p.locator("dialog").count()) ? p.locator("dialog") : p)
    .getByRole("button", { name, exact: true })
    .first()
    .click();
await p.waitForSelector("h1");
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: "/tmp/df-home.png" });
await click("Reports");
await p.screenshot({ path: "/tmp/df-reports.png", fullPage: true });
await click("Worked example");
await click("Open Receivables");
assert.match(
  await p.locator("tbody tr").filter({ hasText: "Atlas Motors" }).innerText(),
  /1,425,000/,
);
await click("Accounts reports");
await click("Open Trial balance");
await p.pdf({
  path: "/tmp/df-trial.pdf",
  preferCSSPageSize: true,
  printBackground: true,
});
const trialExport = p.waitForEvent("download", { timeout: 10000 });
await click("Download PDF");
await (await trialExport).saveAs("/tmp/df-trial-export.pdf");
const totals = await p.locator("tfoot td").allTextContents();
assert.equal(totals.at(-2), totals.at(-1));
const download = p.waitForEvent("download", { timeout: 10000 });
await click("CSV");
assert.equal((await download).suggestedFilename(), "Delta-Trial balance.csv");
await p.setViewportSize({ width: 390, height: 844 });
assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
await click("Accounts reports");
await p.screenshot({ path: "/tmp/df-reports-phone.png", fullPage: true });
await click("Ageing example");
await click("Review receivables");
assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
await p.screenshot({ path: "/tmp/ar-phone.png", fullPage: true });
await p.setViewportSize({ width: 1360, height: 930 });
await p.screenshot({ path: "/tmp/ar-home.png", fullPage: true });
await p.locator(".age-bands button").last().click();
assert.equal(await p.locator(".ar-list tbody tr").count(), 2);
await click("Victoria Logistics");
const single = p.waitForEvent("download", { timeout: 10000 });
await click("Download PDF");
await (await single).saveAs("/tmp/df-single.pdf");
await click("Close");
const bulk = p.waitForEvent("download", { timeout: 10000 });
await click("All statements (10) · ZIP");
await (await bulk).saveAs("/tmp/df-all.zip");
await p.getByLabel("Statement from").fill(ago(6));
await click("Victoria Logistics");
assert.equal(await p.locator("dialog tbody tr").count(), 2);
assert.match(
  await p.locator("dialog tbody tr").first().innerText(),
  /4,600,000.00 Dr/,
);
await click("Close");
const short = p.waitForEvent("download", { timeout: 10000 });
await click("Shortlist (2)");
await (await short).saveAs("/tmp/df-short.zip");
await p.getByLabel("Statement from").fill(ago(-1));
await p.getByRole("alert").waitFor();
await p.reload();
await p.getByRole("heading", { name: "Receivables", exact: true }).waitFor();
await click("Accounts reports");
await click("Workspace");
await p.setViewportSize({ width: 1360, height: 930 });
await click("New voucher");
await p
  .getByRole("combobox", { name: "Currency", exact: true })
  .selectOption("UGX");
await p.getByLabel("UGX per USD").fill("3750");
await p.getByLabel("Debit account").selectOption("Bank · Absa");
await p.getByLabel("Credit account").selectOption("Client · Atlas Motors");
await p.getByLabel("Amount", { exact: true }).fill("1500");
await p.getByLabel("Narration").fill("Test voucher");
await click("Post voucher");
await click("Open Journal");
await p.pdf({
  path: "/tmp/df-journal.pdf",
  preferCSSPageSize: true,
  printBackground: true,
  pageRanges: "1-2",
});
await p.getByPlaceholder("Reference or name").fill("JV-00001");
assert.equal(await p.locator("tbody tr").count(), 2);
await click("Dashboard");
await click("New transaction");
await click("Forex buy");
await p.getByLabel("Amount", { exact: true }).fill("2500");
await click("Post transaction");
await p.getByText("USD 2,500.00").first().waitFor();
await click("Payments");
await click("New TT payment");
const form = p.locator("dialog");
const fill = async (label, value) =>
  form.getByLabel(label, { exact: true }).fill(value);
const destination = form.getByLabel("Receiving country");
const receiving = form.getByRole("combobox", { name: "Receiving currency" });
for (const [country, code] of [
  ["CN", "CNY"],
  ["HK", "HKD"],
  ["JP", "JPY"],
]) {
  await destination.selectOption(country);
  assert.equal(await receiving.inputValue(), code);
}
await fill("Recipient gets · JPY", "150000");
await fill("Rate · UGX per JPY", "25");
await fill("SWIFT charges · UGX", "50000");
await form.getByText("UGX 3,800,000.00", { exact: true }).waitFor();
await form.getByLabel("Company").selectOption("Atlas Motors");
await form.getByLabel("Remitter").selectOption("Delta Trading Limited");
await click("Add beneficiary");
await fill("Search SWIFT/BIC or bank name", "BOTK");
await form
  .locator(".bic-match")
  .filter({ hasText: "BOTKJPJTXXX" })
  .click({ timeout: 10000 });
assert.equal(
  await form.getByLabel("SWIFT / BIC", { exact: true }).inputValue(),
  "BOTKJPJTXXX",
);
await fill("Beneficiary name", "Tokyo Motors");
await fill("Account number", "12345678");
await fill("Beneficiary address", "Tokyo");
await fill("Bank address (optional)", "Tokyo, Japan");
await click("Save beneficiary");
await fill("Invoice reference (optional)", "INV-JP-2048");
assert.equal(
  await form.getByText(/Payment purpose|Legal document|Nationality/).count(),
  0,
);
assert.equal(await form.getByLabel("UGX per USD").count(), 0);
await form.evaluate((d) => (d.scrollTop = 0));
await p.screenshot({ path: "/tmp/tt-entry.png" });
await click("Post for approval");
await form.getByText("INV-JP-2048").waitFor();
await form.getByText("Delta Trading Limited", { exact: true }).waitFor();
await click("Edit details");
assert.equal(
  await form.getByLabel("Invoice reference (optional)").inputValue(),
  "INV-JP-2048",
);
await click("Post for approval");
await p.screenshot({ path: "/tmp/tt-review.png" });
const submission = p.waitForEvent("download", { timeout: 10000 });
await click("Confirm & download PDF");
await (await submission).saveAs("/tmp/df-pending.pdf");
await p.reload();
await click("Approvals 4");
const reopen = () =>
  p.getByText("JPY 150,000.00", { exact: true }).first().click();
await reopen();
await fill("UGX per USD", "3800");
await click("Authorise client debit");
await reopen();
assert.equal(
  await p.getByRole("button", { name: "Confirmation PDF" }).count(),
  0,
);
await form.getByLabel("Funding bank").selectOption("Stanbic USD");
await fill("Bank rate · JPY per USD", "155");
await fill("Bank SWIFT charges · USD", "12");
await form.getByText("USD 979.74", { exact: true }).waitFor();
await click("Authorise bank funding");
const approvalTabs = p.getByRole("group", { name: "Approval status" });
assert.equal(
  await approvalTabs.locator("[aria-pressed=true]").innerText(),
  "Pending",
);
const approvedRow = p
  .locator(".records tbody tr")
  .filter({ hasText: "JPY 150,000.00" });
assert.equal(await approvedRow.count(), 0);
await click("Approved");
await approvedRow.locator(".Approved").waitFor();
await click("Canceled");
assert.equal(
  await p.locator(".records tbody tr:not(:has(.Cancelled))").count(),
  0,
);
await click("Payments");
await reopen();
const receipt = p.waitForEvent("download", { timeout: 10000 });
await click("Confirmation PDF");
await (await receipt).saveAs("/tmp/df-tt.pdf");
await p.getByText("Internal posting history · USD").click();
await p.pdf({ path: "/tmp/df-trade-print.pdf", preferCSSPageSize: true });
await click("Close");
await click("Reports");
await click("Open TT ledger · USD");
await p.getByText("Bank · Stanbic USD", { exact: true }).waitFor();
await p.goto(appUrl("#payments"));
await p.setViewportSize({ width: 390, height: 844 });
for (const aed of [false, true]) {
  await p.setViewportSize({ width: 390, height: 844 });
  await click("New TT payment");
  const send = form.getByLabel("Send currency");
  assert.equal(await send.inputValue(), "UGX");
  await send.selectOption(aed ? "AED" : "USD");
  await destination.selectOption("JP");
  await form.getByLabel("Company").selectOption("Atlas Motors");
  await form.getByLabel("Remitter").selectOption("Delta Trading Limited");
  await form
    .getByRole("combobox", { name: "Beneficiary", exact: true })
    .selectOption("Tokyo Motors");
  await fill("Recipient gets · JPY", "120000");
  const code = aed ? "AED" : "USD";
  await fill("Rate · " + code + " per JPY", aed ? "0.025" : "0.007");
  await fill("SWIFT charges · " + code, "15");
  await form
    .getByText(aed ? "AED 3,015.00" : "USD 855.00", { exact: true })
    .waitFor();
  assert(await form.evaluate((d) => d.scrollWidth <= d.clientWidth));
  await form.evaluate((d) => (d.scrollTop = 0));
  await p.screenshot({ path: "/tmp/tt-mobile.png" });
  await click("Post for approval");
  assert(await form.evaluate((d) => d.scrollWidth <= d.clientWidth));
  const mobileCopy = p.waitForEvent("download", { timeout: 10000 });
  await click("Confirm & download PDF");
  await (
    await mobileCopy
  ).saveAs(aed ? "/tmp/df-pending-aed.pdf" : "/tmp/df-pending-mobile.pdf");
  await click("Toggle navigation");
  await click("Approvals 4");
  await click("Approved");
  await click("Pending");
  const paymentRow = () =>
    p.getByText("JPY 120,000.00", { exact: true }).first().click();
  await paymentRow();
  if (aed) await fill("AED per USD", "3.6725");
  await click("Authorise client debit");
  await paymentRow();
  await form.getByLabel("Funding bank").selectOption("Absa USD");
  await fill("Bank rate · JPY per USD", "150");
  await fill("Bank SWIFT charges · USD", "9");
  await form.getByText("USD 809.00", { exact: true }).waitFor();
  await click("Authorise bank funding");
  await p.setViewportSize({ width: 1360, height: 930 });
  await click("Payments");
  await paymentRow();
  const usdPDF = p.waitForEvent("download", { timeout: 10000 });
  await click("Confirmation PDF");
  await (
    await usdPDF
  ).saveAs(aed ? "/tmp/df-tt-aed.pdf" : "/tmp/df-tt-usd.pdf");
  await click("Close");
}
await click("Forex desk");
const balance = p.locator(".funds strong").first();
const before = await balance.innerText();
const ticket = p.locator(".ticket");
const tradeDate = ticket.getByLabel("Transaction date");
assert(await tradeDate.isVisible());
assert(await tradeDate.inputValue());
assert.equal(await ticket.locator("details").count(), 0);
const defaultRate = ticket.getByLabel("Default currency rate (UGX per USD)");
assert.equal(await defaultRate.count(), 0);
const picker = p.getByLabel("Foreign currency");
assert.equal(await picker.inputValue(), "USD");
await p.screenshot({ path: "/tmp/desk-home.png", fullPage: true });
await picker.selectOption("EUR");
await p.getByLabel("Amount (EUR)").fill("10");
assert.equal(await p.locator(".quote strong").innerText(), "43,218.00");
assert(await p.getByRole("button", { name: "Post — WE BUY EUR" }).isDisabled());
assert.equal(await defaultRate.inputValue(), "");
await defaultRate.fill("3800");
assert.match(await ticket.locator(".quote").textContent(), /USD 11.37/);
assert(await p.getByRole("button", { name: "Post — WE BUY EUR" }).isEnabled());
await click("Post — WE BUY EUR");
await picker.selectOption("USD");
assert.equal(await defaultRate.count(), 0);
await p.getByLabel("Amount (USD)").fill("100");
await p.getByLabel("Rate (UGX / USD)").fill("3850");
assert.equal(await p.locator(".quote strong").innerText(), "385,000.00");
await click("Post — WE BUY USD");
assert.notEqual(await balance.innerText(), before);
await click("We sell USD");
await click("Enter amount in UGX");
await p.getByLabel("Amount (UGX)").fill("385000");
assert.equal(await p.locator(".quote strong").innerText(), "100.00");
await p.setViewportSize({ width: 390, height: 844 });
assert(await tradeDate.isVisible());
await p.screenshot({ path: "/tmp/desk-mobile.png", fullPage: true });
assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
await click("Post — WE SELL USD");
assert.equal(await balance.innerText(), before);
await p.setViewportSize({ width: 1360, height: 930 });
await click("Calendar");
await p
  .locator(".period select")
  .nth(new Date().getMonth())
  .selectOption("Closed");
await click("Forex desk");
await click("We sell USD");
await p.getByLabel("Amount (USD)").fill("500");
await click("Post — WE SELL USD");
await p.getByRole("alert").waitFor();

await click("Dashboard");
await p.setViewportSize({ width: 390, height: 844 });
await p.screenshot({ path: "/tmp/df-phone.png", fullPage: true });
assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
await browser.close();
