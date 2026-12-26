import React, { useState } from "react";
import { ArrowRight } from "lucide-react";
import { modules } from "../../staticData/data.js";
import { money } from "../../pages/transactions/transactionConfig.js";
import { useApp } from "../AppContext.js";

export function WorkspaceSearch() {
  const { can, go, open, rows } = useApp();
  const [query, setQuery] = useState("");
  const has = (text) => text.toLowerCase().includes(query.trim().toLowerCase());
  return (
    <>
      <input
        type="search"
        autoFocus
        aria-label="Find a page or transaction"
        placeholder="Find a page or transaction…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {modules.map(
        (module, index) =>
          can(module) &&
          has(module) && (
            <button className="option" key={module} onClick={() => go(index)}>
              {module}
              <ArrowRight />
            </button>
          ),
      )}
      {rows
        .filter((row) => has(Object.values(row).join(" ")))
        .slice(0, 8)
        .map((row) => (
          <button
            className="option"
            key={row.type + row.id}
            onClick={() => open(row)}
          >
            {row.id} · {row.type}
            <b>{money(row)}</b>
          </button>
        ))}
    </>
  );
}
