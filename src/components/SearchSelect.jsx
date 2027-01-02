import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { ChevronDown, Search } from "lucide-react";
import { Req } from "./Field.jsx";
import { useRemoteSearch } from "./useRemoteSearch.js";

const searchText = (option) =>
  [option.code, option.name, option.display].join(" ").toLowerCase();

// Dropdown with a search box inside its list. `options` are [{ name, code,
// display }] and `value` is a name. `onChange` gets the chosen name, or "" for the
// `placeholder` row. With `search(text)` the server is asked for more options.
export function SearchSelect({
  label,
  options,
  value,
  onChange,
  placeholder,
  search,
  required = false,
}) {
  const id = useId();
  const box = useRef(),
    trigger = useRef(),
    list = useRef(),
    input = useRef(), // The search box.
    held = useRef(); // Carries the value for form validation.
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState(""),
    [index, highlight] = useState(0);
  const text = query.trim();
  const { rows: found, busy } = useRemoteSearch(text, search);
  const listed = new Set(options.map((option) => option.name));
  const matches = [
    ...options,
    ...found.filter((option) => !listed.has(option.name)),
  ].filter((option) => searchText(option).includes(text.toLowerCase()));
  const rows = [{ name: "", display: placeholder }, ...matches];

  useLayoutEffect(() => {
    if (!open) return;
    input.current.focus({ preventScroll: true });
    // The list can reach below the visible part of a dialog.
    box.current.lastElementChild.scrollIntoView({ block: "nearest" });
  }, [open]);
  useLayoutEffect(() => {
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }, [index, query, open]);
  // React sets the value without an event, so tell the validation to look again.
  useEffect(() => {
    held.current.dispatchEvent(new Event("input", { bubbles: true }));
  }, [value]);

  function show() {
    setQuery("");
    highlight(Math.max(0, options.findIndex((o) => o.name === value) + 1));
    setOpen(true);
  }
  function hide() {
    setOpen(false);
    setQuery(""); // Also stops a search that is still waiting.
  }
  function pick(option) {
    onChange(option.name);
    hide();
    trigger.current.focus();
  }
  function onKeyDown(e) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape") {
      // Close the list only, not the whole dialog.
      e.preventDefault();
      e.stopPropagation();
      hide();
      trigger.current.focus();
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = index + (e.key === "ArrowDown" ? 1 : -1);
      highlight(Math.max(0, Math.min(rows.length - 1, next)));
    }
    if (e.key === "Enter") {
      e.preventDefault(); // Do not submit the form.
      if (rows[index]) pick(rows[index]);
    }
  }
  const chosen = options.find((option) => option.name === value);
  return (
    <div
      className="search-select"
      ref={box}
      onBlur={(e) => {
        if (open && !box.current.contains(e.relatedTarget)) hide();
      }}
    >
      <label>
        <span className="label-text" id={id + "-label"}>
          {label}
          {required && <Req />}
        </span>
        <input
          ref={held}
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          required={required}
          value={value}
          onChange={() => {}}
          onFocus={() => trigger.current.focus()}
        />
        <button
          type="button"
          ref={trigger}
          className={value ? "" : "unset"}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-labelledby={id + "-label " + id + "-value"}
          onClick={() => (open ? hide() : show())}
          onKeyDown={(e) => {
            if (open || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
            e.preventDefault();
            show();
          }}
        >
          <span id={id + "-value"}>
            {value ? chosen?.display || value : placeholder}
          </span>
          <ChevronDown />
        </button>
      </label>
      {open && (
        <div
          className="search-select-panel"
          onMouseDown={(e) => {
            // Keep focus in the search box, also when the list is scrolled.
            if (e.target !== input.current) e.preventDefault();
          }}
        >
          <div className="search-select-box">
            <input
              ref={input}
              role="combobox"
              aria-label={"Search " + label.toLowerCase()}
              aria-autocomplete="list"
              aria-expanded="true"
              aria-controls={id + "-options"}
              aria-activedescendant={rows[index] ? id + index : undefined}
              autoComplete="off"
              placeholder="Search by name or code"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                // The first match, or the placeholder row without a search.
                highlight(e.target.value.trim() ? 1 : 0);
              }}
              onKeyDown={onKeyDown}
            />
            <Search />
          </div>
          <div
            role="listbox"
            id={id + "-options"}
            aria-labelledby={id + "-label"}
            ref={list}
          >
            {rows.map((option, i) => (
              <div
                role="option"
                id={id + i}
                key={option.name}
                className={option.name ? "" : "unset"}
                aria-selected={index === i}
                onClick={() => pick(option)}
              >
                {option.display || option.name}
                {option.code && <small>{option.code}</small>}
              </div>
            ))}
          </div>
          {(busy || !matches.length) && (
            <small role="status">
              {busy ? "Searching…" : "No matching " + label.toLowerCase()}
            </small>
          )}
        </div>
      )}
    </div>
  );
}
