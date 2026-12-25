import { customerCopy } from "../commonFunctions/tt.js";
import { jsPDF } from "jspdf";
import { brand } from "./brand.js";
import { day, fmt } from "../staticData/data.js";

const navy = brand.navy,
  gold = brand.gold,
  muted = "#53647b",
  pale = "#f1f5fa",
  white = "#ffffff";
export async function logoBytes() {
  const response = await fetch(brand.logo);
  if (!response.ok) throw Error("Unable to load letterhead");
  return new Uint8Array(await response.arrayBuffer());
}

// A4 points. Every page uses the same 40 pt margins and reserved footer.
export function documentLayout(logo, title, subtitle, reference) {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  doc.setProperties({
    title: brand.name + " - " + title + " - " + reference,
    author: brand.name,
  });
  function text(
    value,
    x,
    y,
    size = 10,
    bold = false,
    align = "left",
    color = navy,
    width = 515,
  ) {
    const s = String(value ?? "")
      .replace(/\s+/g, " ")
      .trim();
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size);
    const w = doc.getTextWidth(s);
    if (w > width) doc.setFontSize((size * width) / w);
    doc.setTextColor(color).text(s, x, y, { align });
  }
  function rule(y, x = 40, end = 555, color = "#d9e1eb") {
    doc.setDrawColor(color).setLineWidth(0.6).line(x, y, end, y);
  }
  function box(y, h, color = pale, r = 6, x = 40, w = 515) {
    doc.setFillColor(color);
    if (r) doc.roundedRect(x, y, w, h, r, r, "F");
    else doc.rect(x, y, w, h, "F");
  }
  function pdfHeader() {
    box(0, 843, white, 0, 0, 596);
    box(0, 5, navy, 0, 0, 596);
    box(0, 5, gold, 0, 0, 134);
    doc.addImage(logo, "PNG", 27, 19, 130, 78, "delta", "FAST");
    text(title, 555, 56, 22, true, "right", navy, 365);
    text(subtitle, 555, 76, 10, false, "right", muted, 365);
    rule(107);
  }
  function page() {
    doc.addPage();
    pdfHeader();
  }
  function ribbon(y, items) {
    box(y, 78, navy, 8);
    const step = 515 / items.length;
    items.forEach(([label, value], i) => {
      const x = 40 + step * i;
      if (i)
        doc
          .setLineWidth(0.55)
          .setDrawColor("#354967")
          .line(x, y + 17, x, y + 61);
      text(
        label.toUpperCase(),
        x + 16,
        y + 26,
        8.2,
        true,
        "left",
        i === 0 ? "#ffbf45" : "#c9d5e9",
        step - 32,
      );
      text(
        value,
        x + 16,
        y + 55,
        items.length === 2 ? 20 : 16,
        true,
        "left",
        white,
        step - 32,
      );
    });
  }
  function section(name, y, right = "") {
    box(y - 10, 11, gold, 1, 40, 3);
    text(name, 50, y, 12, true, "left", navy, 300);
    text(right, 555, y, 9, false, "right", muted, 195);
  }
  function cells(y, row, widths, left, size = 9, bold = false, color = navy) {
    let x = 40;
    row.forEach((value, i) => {
      const w = widths[i],
        align = i < left ? "left" : "right";
      text(
        value,
        x + (align === "left" ? 7 : w - 7),
        y,
        size,
        bold,
        align,
        color,
        w - 14,
      );
      x += w;
    });
  }
  function footer(note) {
    const pages = doc.getNumberOfPages();
    for (let n = 1; n <= pages; n++) {
      doc.setPage(n);
      rule(775);
      text(brand.name, 40, 793, 9, true);
      text(brand.website, 555, 793, 9, false, "right", muted);
      text("DEMO   /   " + note, 40, 811, 8, false, "left", muted, 405);
      text(
        reference + "    /    " + n + " of " + pages,
        555,
        811,
        8,
        true,
        "right",
        navy,
        105,
      );
    }
  }
  pdfHeader();
  return { doc, text, rule, box, page, ribbon, section, cells, footer };
}

export function confirmationPDF(r, logo) {
  if (r.type !== "TT payment" || r.status !== "Approved")
    throw Error("Payment is not approved");
  return paymentDocument(r, logo, false);
}
export function submissionPDF(r, logo) {
  if (
    r.type !== "TT payment" ||
    !r.id ||
    !["Pending", "Funding"].includes(r.status)
  )
    throw Error("No pending TT instruction");
  return paymentDocument(r, logo, true);
}
function paymentDocument(r, logo, pending) {
  const { doc, text, box, rule, ribbon, section, footer, page } =
    documentLayout(
      logo,
      pending ? "TT submission confirmation" : "TT payment confirmation",
      "Telegraphic transfer   /   " + r.id,
      r.id,
    );
  const copy = customerCopy(r);
  if (pending) {
    box(126, 23, "#fff2d9", 10, 40, 120);
    doc.setFillColor("#aa6200").circle(53, 137.5, 3, "F");
    text("Pending approval", 62, 141, 9, true, "left", "#804600");
  } else {
    box(126, 23, "#e4f6ee", 10, 40, 86);
    doc.setFillColor("#097954").circle(53, 137.5, 3, "F");
    text("Approved", 62, 141, 9, true, "left", "#086346");
  }
  text(
    "DEMO   /   No funds were transferred",
    555,
    141,
    9,
    true,
    "right",
    muted,
  );
  ribbon(166, copy.highlights);
  let y = 281;
  function group(title, fields) {
    if (y > 664) {
      page();
      y = 140;
    }
    section(title, y);
    y += 15;
    for (const [key, v, emphasis] of fields) {
      if (!v) continue;
      doc.setFont("helvetica", "bold").setFontSize(10.5);
      const parts = doc.splitTextToSize(String(v), 310);
      for (let i = 0; i < parts.length; i++) {
        if (y > 726) {
          page();
          section(title + " (continued)", 135);
          y = 150;
        }
        const height = emphasis ? 30 : 21;
        if (emphasis) box(y, height, pale, 4);
        text(
          key + (i ? " (cont.)" : ""),
          50,
          y + 15,
          10,
          !!emphasis,
          "left",
          emphasis ? navy : muted,
        );
        text(
          parts[i],
          545,
          y + 15,
          emphasis ? 12 : 10.5,
          true,
          "right",
          navy,
          310,
        );
        y += height;
      }
      if (!emphasis) rule(y);
    }
    y += 30;
  }
  group("Transfer details", copy.details);
  group("Payment breakdown", copy.pricing);
  footer(
    pending
      ? "Submission only. Payment is pending approval. This is not proof of payment."
      : "Simulated approval only. This document is not proof of bank settlement.",
  );
  return doc;
}
export async function downloadReceipt(r) {
  confirmationPDF(r, await logoBytes()).save(
    "Delta-TT-confirmation-" + r.id + ".pdf",
  );
}

export function trialPDF(
  { period, source, header, rows, footer: totals, difference },
  logo,
) {
  const { doc, text, rule, box, page, ribbon, section, cells, footer } =
    documentLayout(logo, "Trial balance", period + "   /   " + source, "TB");
  const widths = [143, 45, 82, 58, 93, 94];
  const row = (y, items, ...args) => cells(y, items, widths, 2, ...args);
  ribbon(128, [
    ["Debits / USD", totals[4]],
    ["Credits / USD", totals[5]],
    ["Difference / USD", fmt(difference / 100)],
  ]);
  let y = 241;
  function columns() {
    section(
      "Account balances",
      y,
      difference === 0 ? "Balanced in USD" : "Review difference",
    );
    y += 12;
    box(y, 22, navy, 3);
    row(y + 14, ["Account", "CCY", ...header.slice(2)], 8, true, white);
    y += 22;
  }
  columns();
  let group = "";
  rows.forEach((values, index) => {
    const subtotal = !values[1];
    const height = subtotal ? 19 : 17;
    const needed =
      height + (subtotal ? 17 : 0) + (index >= rows.length - 2 ? 38 : 0);
    if (y + needed > 748) {
      page();
      y = 132;
      columns();
      if (!subtotal) {
        box(y, 19, pale, 0);
        text(group + " (continued)", 47, y + 13, 9, true);
        y += 19;
      }
    }
    if (subtotal) {
      group = values[0];
      box(y, height, pale, 0);
    }
    const label = subtotal ? group : values[0].replace(/^↳ /, "");
    row(y + 12, [label, ...values.slice(1)], subtotal ? 8.7 : 8.4, subtotal);
    y += height;
    if (!subtotal) rule(y);
  });
  box(y, 26, navy, 3);
  row(y + 17, ["Total", "", "", "", totals[4], totals[5]], 9, true, white);
  text(
    "Subtotals are shown by account group. The total counts each account balance once.",
    40,
    y + 42,
    8.3,
    false,
    "left",
    muted,
  );
  footer("Closing balances in USD. Average rate is currency units per USD.");
  return doc;
}
export async function downloadTrial(report) {
  trialPDF(report, await logoBytes()).save(
    "Delta-Trial-balance-" + report.period.replaceAll(" ", "-") + ".pdf",
  );
}
