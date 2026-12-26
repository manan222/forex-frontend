// The day a bank opened, or "" when it is not known. The server can leave it out,
// and the bank form then fills in today, kept only in this browser. Such a date
// must not limit any transaction, so in a server session (which has Lookups) only
// a date the server returned counts.
export const openedOn = (bank, data) =>
  (!Array.isArray(data.Lookups) || bank.openingDateFromServer) &&
  bank["Opening date"]
    ? bank["Opening date"]
    : "";
