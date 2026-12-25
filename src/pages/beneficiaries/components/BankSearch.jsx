import React from "react";
import { Search } from "lucide-react";
import { Req } from "../../../components/Field.jsx";
import { BankResults } from "./BankResults.jsx";

// Search box for a SWIFT/BIC or bank name. A bank must be picked explicitly:
// typing never selects one.
export function BankSearch({ bankSearch, inputRef, chosen, onType, onSelect }) {
  const { query, results, active, open, setOpen, searching } = bankSearch;
  function onKeyDown(e) {
    if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      const next = Math.max(0, Math.min(results.length - 1, active + step));
      bankSearch.setActive(next);
      document
        .getElementById("bic-" + next)
        ?.scrollIntoView({ block: "nearest" });
    }
    if (e.key === "Enter") {
      // Never submit the form from the search box.
      e.preventDefault();
      if (searching && results[active]) onSelect(results[active]);
    }
  }
  return (
    <div
      className="full bic-search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <label>
        <span className="label-text">
          Search SWIFT/BIC or bank name
          <Req />
        </span>
        <span>
          <Search />
          <input
            ref={inputRef}
            required
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={searching}
            aria-controls="bic-options"
            aria-activedescendant={
              searching && active >= 0 ? "bic-" + active : undefined
            }
            autoComplete="off"
            placeholder="Enter a SWIFT code or bank name"
            value={query}
            onFocus={() => {
              if (!chosen) setOpen(true);
            }}
            onChange={(e) => onType(e.target.value)}
            onKeyDown={onKeyDown}
          />
        </span>
      </label>
      {searching && <BankResults bankSearch={bankSearch} onSelect={onSelect} />}
      <small>
        Enter at least 3 characters. Data by{" "}
        <a
          href="https://bicswiftcode.com/en/api/"
          target="_blank"
          rel="noreferrer"
        >
          BICSwiftCode
        </a>{" "}
        and{" "}
        <a href="/bic/SOURCE.txt" target="_blank" rel="noreferrer">
          ListBase
        </a>
        . Confirm routing details with the bank.
      </small>
    </div>
  );
}
