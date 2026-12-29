import React, { useId, useLayoutEffect, useRef, useState } from "react";
import { useRemoteSearch } from "../../../components/useRemoteSearch.js";
import { focusNext } from "../voucher.js";

const searchText = (account) =>
  [account.code, account.name, account.display].join(" ").toLowerCase();

// Searchable account list. `query` is null while the list is closed; the input
// then shows the chosen account.
export function AccountPicker({ label, accounts, value, choose, search }) {
  const id = useId();
  const list = useRef();
  const [query, setQuery] = useState(null),
    [index, highlight] = useState(0);
  const open = query !== null;
  const text = (query || "").trim();
  const { rows: found } = useRemoteSearch(open ? text : "", search);
  const listed = new Set(accounts.map((account) => account.name));
  const source = [
    ...accounts,
    ...found.filter((account) => !listed.has(account.name)),
  ];
  const matches = source.filter((account) =>
    searchText(account).includes((query || "").toLowerCase()),
  );
  useLayoutEffect(() => {
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }, [index, query]);

  function show(text) {
    setQuery(text);
    highlight(0);
  }
  function pick(account) {
    choose(account);
    show(null);
  }
  function move(step) {
    if (!open) return show("");
    highlight(Math.max(0, Math.min(matches.length - 1, index + step)));
  }
  function onKeyDown(e) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape" && open) {
      // Close the list only, not the whole dialog.
      e.preventDefault();
      e.stopPropagation();
      setQuery(null);
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      move(e.key === "ArrowDown" ? 1 : -1);
    }
    if (e.key === "Enter" && (open || !value)) {
      e.preventDefault();
      e.stopPropagation();
      if (!open) return show("");
      if (!matches[index]) return;
      const el = e.target;
      pick(matches[index]);
      // Wait for the fields this choice enables, then go to the next one.
      requestAnimationFrame(() => {
        if (document.activeElement === el) focusNext(el);
      });
    }
  }
  return (
    <div className="account-picker">
      <label>
        {label} account
        <input
          role="combobox"
          aria-autocomplete="list"
          aria-controls={id + "-options"}
          aria-expanded={open}
          aria-activedescendant={open && matches[index] ? id + index : undefined}
          autoComplete="off"
          placeholder="Name or code"
          value={query ?? value}
          onFocus={(e) => e.target.select()}
          onClick={() => {
            if (!open) setQuery("");
          }}
          onBlur={() => show(null)}
          onChange={(e) => {
            if (value) choose(null);
            show(e.target.value);
          }}
          onKeyDown={onKeyDown}
        />
      </label>
      {open && (
        <div role="listbox" id={id + "-options"} ref={list}>
          {matches.map((account, i) => (
            <div
              role="option"
              id={id + i}
              aria-selected={index === i}
              key={account.display || account.name}
              onMouseDown={(e) => e.preventDefault()} // Keep focus in the input.
              onClick={() => pick(account)}
            >
              {account.display || account.name} <small>{account.code}</small>
            </div>
          ))}
          {!matches.length && <small>No matching accounts</small>}
        </div>
      )}
    </div>
  );
}
