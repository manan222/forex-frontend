import { bands } from "../../../commonFunctions/ageing.js";
import { csv } from "../../../documents/csv.js";

// Every age band together. Other values are positions in `bands`.
export const ALL_BANDS = -1;

export const uniqueClients = (rows) => [
  ...new Set(rows.map((row) => row.client)),
];

// USD cents in one band, or in all of them.
export const bandTotal = (rows, band) =>
  rows.reduce(
    (total, row) => total + (band === ALL_BANDS ? row.usd : row.buckets[band]),
    0,
  );

// Accounts clients owe money on, one row per client and currency.
export const debitAccounts = (clients) =>
  clients.flatMap((client) =>
    client.accounts
      .filter((account) => account.usd > 0)
      .map((account) => ({ ...account, client })),
  );

export const matchAccounts = (accounts, { query, currency, country }) =>
  accounts.filter(
    (row) =>
      (!country || row.client.country === country) &&
      (!currency || row.currency === currency) &&
      (row.client.name + " " + row.client.code)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );

// Accounts with a debit in the band, the largest first.
export const inBand = (rows, band) =>
  rows
    .filter((row) => band === ALL_BANDS || row.buckets[band] > 0)
    .sort((a, b) => bandTotal([b], band) - bandTotal([a], band));

export function exportReceivables(rows, date) {
  csv("Receivables-" + date, [
    [
      "Client",
      "Code",
      "Country",
      "As of",
      "Currency",
      "Debit balance",
      "USD value",
      ...bands.map((band) => band + " USD"),
    ],
    ...rows.map(({ client, currency, balance, usd, buckets }) => [
      client.name,
      client.code,
      client.country,
      date,
      currency,
      balance / 100,
      usd / 100,
      ...buckets.map((value) => value / 100),
    ]),
  ]);
}
