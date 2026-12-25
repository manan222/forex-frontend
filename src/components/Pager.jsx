import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PAGE_SIZE, pageSizes } from "../commonFunctions/pages.js";

// Page numbers with gaps, e.g. 1 … 4 5 6 … 20.
function pageList(page, pages) {
  const keep = new Set([1, pages, page - 1, page, page + 1]);
  const list = [];
  for (let n = 1; n <= pages; n++) {
    if (!keep.has(n)) continue;
    if (list.length && n - list.at(-1) > 1) list.push("gap" + n);
    list.push(n);
  }
  return list;
}
export function Pager({
  total,
  page,
  size,
  setPage,
  setSize,
  label = "records",
  sizes = pageSizes,
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  // Shown for an empty list as well, so its table keeps the same height.
  const first = total ? (page - 1) * size + 1 : 0,
    last = Math.min(total, page * size);
  return (
    <div role="navigation" className="pager" aria-label={"Pages of " + label}>
      <span className="pager-count">
        {first.toLocaleString()}–{last.toLocaleString()} of{" "}
        {total.toLocaleString()}
      </span>
      <label className="pager-size">
        Rows
        <select value={size} onChange={(e) => setSize(+e.target.value)}>
          {sizes.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <div className="pager-pages">
        <button
          type="button"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft />
        </button>
        {pageList(page, pages).map((n) =>
          typeof n === "string" ? (
            <span key={n} className="pager-gap">
              …
            </span>
          ) : (
            <button
              type="button"
              key={n}
              aria-label={"Page " + n}
              aria-current={n === page ? "page" : undefined}
              onClick={() => setPage(n)}
            >
              {n}
            </button>
          ),
        )}
        <button
          type="button"
          aria-label="Next page"
          disabled={page >= pages}
          onClick={() => setPage(page + 1)}
        >
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}
// Slice a list for the current page and keep the page in range as the list shrinks.
export function usePages(list, initialSize = PAGE_SIZE) {
  const [page, setPage] = useState(1),
    [size, resize] = useState(initialSize);
  const pages = Math.max(1, Math.ceil(list.length / size));
  const current = Math.min(page, pages);
  return {
    rows: list.slice((current - 1) * size, current * size),
    // Position of the first shown row in the whole list.
    start: (current - 1) * size,
    pager: {
      total: list.length,
      page: current,
      size,
      setPage,
      setSize: (n) => {
        resize(n);
        setPage(1);
      },
    },
    reset: () => setPage(1),
    // Show a row just added at the end. The page is clamped to the last one.
    last: () => setPage(Infinity),
  };
}

