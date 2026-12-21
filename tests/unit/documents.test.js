import { trialPDF, confirmationPDF, submissionPDF } from "../../src/documents/documentPDF.js";
import { statementPDF } from "../../src/documents/statementPDF.js";
import { statements } from "../../src/domain/ageing.js";
import { journal } from "../../src/domain/ledger.js";
import { seed, ago, dateKey } from "../../src/demo/data.js";
import fs from "node:fs";
import assert from "node:assert/strict";
const logo = fs.readFileSync("public/brand/delta.png");
const client = statements(
  seed.Companies,
  journal(seed),
  ago(740),
  dateKey(),
).find((c) => c.accounts.some((a) => a.movements.length > 50));
const statement = statementPDF(client, "Workspace", logo);
assert(
  Buffer.from(statement)
    .toString("latin1")
    .match(/\/Type \/Page\b/g).length > 2,
);
const rows = [
  ["Assets", "", "", "", "", ""],
  ...Array.from({ length: 80 }, (_, i) => [
    "Bank " + (i + 1),
    "USD",
    "—",
    "1.0000",
    "100.00",
    "—",
  ]),
  ["Liabilities", "", "", "", "", ""],
  ["Loans", "USD", "—", "1.0000", "—", "8,000.00"],
];
const trial = trialPDF(
  {
    period: "As of " + dateKey(),
    source: "Layout test",
    header: [
      "Account",
      "Currency",
      "Foreign balance",
      "Avg. rate",
      "Debit USD",
      "Credit USD",
    ],
    rows,
    footer: ["", "", "", "", "8,000.00", "8,000.00"],
    difference: 0,
  },
  logo,
);
assert(trial.getNumberOfPages() > 2);
assert.throws(
  () => confirmationPDF({ type: "TT payment", status: "Pending" }, logo),
  /not approved/,
);
for (const status of ["Draft", "Approved", "Cancelled"]) {
  assert.throws(
    () => submissionPDF({ type: "TT payment", id: "DF-1", status }, logo),
    /No pending TT instruction/,
  );
}
if (process.env.PDF_PREVIEW) {
  fs.writeFileSync("/tmp/df-long.pdf", statement);
  trial.save("/tmp/df-many.pdf");
}
