import { useEffect, useState } from "react";

// Debounce: ask the server only after this many milliseconds without a key.
const SEARCH_DELAY = 500;

// Ask the server for what is typed. `search(text)` resolves to rows; without it, or
// without text, nothing is requested. A late answer to an earlier text is dropped.
export function useRemoteSearch(text, search) {
  const [found, setFound] = useState({ text: "", rows: [] });
  const wanted = search ? text.trim() : "";
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    const timer = setTimeout(async () => {
      let rows = [];
      try {
        rows = await search(wanted);
      } catch {
        // `search` tells the user why. The rows listed before stay usable.
      }
      if (live) setFound({ text: wanted, rows });
    }, SEARCH_DELAY);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [wanted]);
  const current = wanted && found.text === wanted;
  return { rows: current ? found.rows : [], busy: !!wanted && !current };
}
