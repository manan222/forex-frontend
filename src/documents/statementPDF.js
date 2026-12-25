import { zipSync } from "fflate";
import { fmt, day } from "../staticData/data.js";
import { bands, signed } from "../commonFunctions/ageing.js";
import { documentLayout, logoBytes } from "./documentPDF.js";
import { brand } from "./brand.js";
export function statementPDF(client, source, logo) {
  const { doc, text, box, rule, section, ribbon, cells, page, footer } =
    documentLayout(
      logo,
      "Client statement",
      day(client.from) + "  –  " + day(client.to) + "    /    " + source,
      client.code,
    );
  const muted = "#53647b";
  function identity() {
    text(client.name, 40, 139, 17, true, "left", brand.navy, 320);
    text(
      client.code + "   /   " + client.country,
      555,
      138,
      10,
      false,
      "right",
      muted,
      180,
    );
  }
  identity();
  if (!client.accounts.length)
    text("No entries through this date. Closing balance USD 0.00.", 40, 185);
  client.accounts.forEach((a, index) => {
    if (index) {
      page();
      identity();
    }
    const { currency, opening, balance, movements, original } = a;
    const debit = movements.reduce((v, l) => v + Math.max(0, l.units), 0);
    const credit = debit + opening - balance;
    ribbon(162, [
      ["Opening / " + currency, signed(opening)],
      ["Debits", fmt(debit / 100)],
      ["Credits", fmt(credit / 100)],
      ["Closing / " + currency, signed(balance)],
    ]);
    const widths = [68, 116, 72, 72, 91, 96];
    const row = (y, items, ...opts) => cells(y, items, widths, 2, ...opts);
    let y = 275;
    function columns() {
      section(
        currency + " account activity",
        y,
        movements.length + " " + (movements.length === 1 ? "entry" : "entries"),
      );
      y += 13;
      box(y, 24, "#f1f5fa", 3);
      row(
        y + 16,
        [
          "Date",
          "Reference / activity",
          "Debit",
          "Credit",
          "Balance",
          "USD balance",
        ],
        8.4,
        true,
        muted,
      );
      y += 24;
    }
    columns();
    function carry(label, units, value) {
      row(y + 17, ["", label, "", "", signed(units), signed(value)], 9, true);
      y += 26;
      rule(y);
    }
    carry("Opening balance", opening, a.openingUsd);
    movements.forEach((l, i) => {
      if (y + 35 + (i === movements.length - 1 ? 163 : 0) > 757) {
        const prev = movements[i - 1];
        page();
        identity();
        y = 174;
        columns();
        carry("Brought forward", prev.balance, prev.carrying);
      }
      const description =
        l.type === "Voucher"
          ? l.units > 0
            ? "Debit voucher"
            : "Credit voucher"
          : l.type;
      row(
        y + 20,
        [
          day(l.date),
          "",
          l.units > 0 ? fmt(l.units / 100) : "—",
          l.units < 0 ? fmt(-l.units / 100) : "—",
          signed(l.balance),
          signed(l.carrying),
        ],
        9,
      );
      text(l.id, 115, y + 14, 9, true, "left", brand.navy, 101);
      text(description, 115, y + 26, 8, false, "left", muted, 101);
      y += 35;
      rule(y);
    });
    box(y, 29, brand.navy, 3);
    row(
      y + 19,
      ["", "Closing balance", "", "", signed(balance), signed(a.usd)],
      9,
      true,
      "#ffffff",
    );
    y += 64;
    section("Outstanding debits by age", y, currency);
    y += 14;
    const total = original.reduce((n, x) => n + x, 0);
    const colors = ["#158365", "#4579ad", "#db9421", "#bb524a"];
    let x = 40;
    box(y, 5, "#edf2f7", 0);
    bands.forEach((band, i) => {
      const w = total ? (515 * original[i]) / total : 0;
      if (w) box(y, 5, colors[i], 0, x, w);
      x += w;
      const left = 40 + 130 * i;
      doc.setFillColor(colors[i]).circle(left + 3, y + 24, 2.6, "F");
      text(band, left + 11, y + 27, 9, false, "left", muted);
      text(
        fmt(original[i] / 100),
        left,
        y + 45,
        11,
        true,
        "left",
        brand.navy,
        120,
      );
    });
    text(
      "Age starts on the posting date. Payments clear the oldest debit first. Days 7, 14 and 30 start the next band.",
      40,
      y + 72,
      8.3,
      false,
      "left",
      muted,
    );
  });
  footer(
    "Dr indicates an amount due from the client. Cr indicates a client credit.",
  );
  return new Uint8Array(doc.output("arraybuffer"));
}
export async function downloadStatements(clients, source, bulk) {
  const logo = await logoBytes();
  const files = {};
  clients.forEach((c, i) => {
    const name = (c.code + "-" + c.name).replace(/[^a-zA-Z0-9_-]+/g, "-");
    files[
      (bulk ? String(i + 1).padStart(3, "0") + "-" : "") +
        name +
        "-" +
        c.from +
        "-to-" +
        c.to +
        ".pdf"
    ] = statementPDF(c, source, logo);
  });
  const blob = new Blob(
    [bulk ? zipSync(files, { level: 1 }) : Object.values(files)[0]],
    { type: bulk ? "application/zip" : "application/pdf" },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = bulk
    ? "Delta-statements-" + clients[0].from + "-to-" + clients[0].to + ".zip"
    : Object.keys(files)[0];
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
