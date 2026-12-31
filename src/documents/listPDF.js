import { day, fmt } from "../staticData/data.js";
import { documentLayout, logoBytes } from "./documentPDF.js";

const navy = "#000d2a";
const muted = "#53647b";
const white = "#ffffff";

const settlementOf = (row) =>
  row.settlement || Number(row.amount) * Number(row.rate);

// A4 listing of forex desk tickets, using the shared letterhead.
export async function downloadDeskPDF(rows) {
  const logo = await logoBytes();
  const layout = documentLayout(
    logo,
    "Forex Dealer Desk",
    "Desk listing",
    "DESK",
  );
  const { doc, text, box, page, cells, footer, rule } = layout;
  const headings = [
    "Doc no.",
    "Date",
    "Type",
    "CCY",
    "Amount",
    "Rate",
    "UGX",
    "Account",
    "Status",
  ];
  const widths = [62, 58, 36, 36, 62, 52, 62, 95, 52];
  let y = 128;
  function columns() {
    box(y, 22, navy, 3);
    cells(y + 14, headings, widths, 4, 8, true, white);
    y += 22;
  }
  columns();
  for (const row of rows) {
    if (y + 20 > 748) {
      page();
      y = 128;
      columns();
    }
    const accounts = [...new Set([row.bank, row.localBank].filter(Boolean))];
    cells(
      y + 12,
      [
        row.id || "—",
        row.date ? day(row.date) : "—",
        row.type === "Forex sell" ? "Sell" : "Buy",
        row.currency || "—",
        fmt(row.amount || 0),
        Number(row.rate || 0).toLocaleString("en-US", {
          maximumFractionDigits: 6,
        }),
        fmt(settlementOf(row) || 0),
        accounts.join(" / ") || "—",
        row.status || "—",
      ],
      widths,
      4,
      8,
    );
    y += 18;
    rule(y);
  }
  if (!rows.length) {
    text("No tickets match the current filters.", 40, y + 20, 10, false, "left", muted);
  }
  footer("Forex dealer desk listing.");
  doc.save("Delta-Forex-desk.pdf");
}
