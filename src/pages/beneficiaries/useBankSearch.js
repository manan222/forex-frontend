import { useEffect, useMemo, useState } from "react";
import { bankMatches, lookupBank } from "../../services/banks.js";
import { hasInternet } from "../../services/connection.js";

const PAGE = 5;
const LOOKUP_DELAY = 350; // Wait for a pause in typing before asking the server.

// The bank directory is a compressed file, read once per visit. A failed read
// gives null and is tried again the next time.
let loading;
function directory() {
  return (loading ??= Promise.all([
    fetch("/bic/branches.gz").then((response) => response.arrayBuffer()),
    import("fflate"),
  ])
    .then(([buffer, { gunzipSync, strFromU8 }]) => {
      const bytes = new Uint8Array(buffer);
      // 31 is the first gzip byte. Some servers unpack .gz files themselves.
      return JSON.parse(strFromU8(bytes[0] === 31 ? gunzipSync(bytes) : bytes));
    })
    .catch(() => {
      loading = null;
      hasInternet(); // Shows the offline bar when that is the reason.
      return null;
    }));
}

// Search the local directory, then ask for live branch details of the five
// banks on screen only. `results` rows are { live }, { missing } or pending.
export function useBankSearch({
  country: initialCountry,
  query: initialQuery,
}) {
  const [country, setCountry] = useState(initialCountry),
    [query, setQuery] = useState(initialQuery),
    [banks, setBanks] = useState([]),
    [open, setOpen] = useState(false),
    [page, setPage] = useState(0),
    [active, setActive] = useState(-1),
    [results, setResults] = useState([]),
    [busy, setBusy] = useState(false);
  const text = query.trim().toUpperCase();
  const searching = open && text.length >= 3;

  useEffect(() => {
    let live = true;
    directory().then((rows) => live && setBanks(rows));
    return () => {
      live = false;
    };
  }, []);
  const matches = useMemo(
    () => bankMatches(banks || [], country, text),
    [banks, country, text],
  );
  useEffect(() => {
    if (!searching) return;
    let live = true;
    const shown = matches.slice(page * PAGE, (page + 1) * PAGE);
    setResults(shown);
    setBusy(true);
    const timer = setTimeout(async () => {
      const found = await Promise.all(
        shown.map(async (bank) => {
          const details = await lookupBank(bank);
          if (!live) return details;
          setResults((rows) =>
            rows.map((row) =>
              row.SWIFT === bank.SWIFT
                ? details || { ...bank, missing: true }
                : row,
            ),
          );
          return details;
        }),
      );
      if (!live) return;
      setBusy(false);
      if (found.length && !found.some(Boolean)) hasInternet();
    }, LOOKUP_DELAY);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [matches, page, searching]);

  return {
    country,
    setCountry,
    query,
    open,
    setOpen,
    searching,
    page,
    active,
    setActive,
    results,
    busy,
    total: matches.length,
    unavailable: banks === null,
    lastPage: (page + 1) * PAGE >= matches.length,
    paged: matches.length > PAGE,
    turnPage: (next) => {
      setActive(-1);
      setPage(next);
    },
    search: (value) => {
      setQuery(value);
      setPage(0);
      setActive(-1);
      setResults([]);
      setOpen(true);
    },
    // Show the chosen code and close the list.
    choose: (swift) => {
      setQuery(swift);
      setOpen(false);
    },
  };
}
