import React, { useRef, useEffect, useLayoutEffect, useState } from "react";
import { Eye, EyeOff, X, ChevronLeft, ChevronRight } from "lucide-react";
import { groupDigits, plainAmount } from "./amount.js";
import { PAGE_SIZE, pageSizes } from "../domain/pages.js";
import { raiseToastLayer } from "./ToastHost.jsx";

export function Modal({ title, close, children, wide }) {
  let ref = useRef();
  useEffect(() => {
    let el = ref.current;
    el.showModal();
    raiseToastLayer();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={wide ? "wide" : ""}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </article>
    </dialog>
  );
}
export const Field = React.forwardRef(function Field(
  {
    label,
    value,
    onChange,
    options,
    type = "text",
    formatOption,
    optional = false,
    ...props
  },
  ref,
) {
  const [visible, setVisible] = useState(false);
  const secret = type === "password";
  const common = {
    value: value ?? "",
    required: !optional,
    onChange: (e) => onChange(e.target.value),
    ...props,
  };
  const mandatory = common.required && !props.readOnly && !props.disabled;
  const input = (
    <input
      ref={ref}
      type={secret && visible ? "text" : type}
      min={type === "number" ? 0 : undefined}
      step="any"
      {...common}
    />
  );
  return (
    <label>
      <span className="label-text">
        {label}
        {mandatory && <Req />}
      </span>
      {type === "amount" ? (
        <AmountInput {...common} onValue={onChange} />
      ) : options ? (
        <select {...common}>
          <option value="" disabled={!optional}>
            Select…
          </option>
          {options.map((o) => (
            <option key={o} value={o}>
              {formatOption?.(o) ?? o}
            </option>
          ))}
        </select>
      ) : secret ? (
        <span className="password">
          {input}
          <button
            type="button"
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        </span>
      ) : (
        input
      )}
    </label>
  );
});
export const status = (s) => <span className={"badge " + s}>{s}</span>;

// Visual marker only: the control's `required` attribute carries the meaning.
// The asterisk is drawn in CSS so it stays out of the label text.
export const Req = () => <span className="req" aria-hidden="true" />;

export { PAGE_SIZE, pageSizes };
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
  if (!total) return null;
  const first = (page - 1) * size + 1,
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
  };
}

// Keyboard-accessible tabs. Pair each tab with <TabPanel id=…>; hidden panels
// stay mounted so their fields keep values and still validate.
export function Tabs({ tabs, value, onChange, label }) {
  const keys = (e, i) => {
    const step = {
      ArrowRight: 1,
      ArrowLeft: -1,
      Home: -i,
      End: tabs.length - 1 - i,
    }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const next = tabs[(i + step + tabs.length) % tabs.length];
    onChange(next.id);
    document.getElementById("tab-" + next.id)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className="tabs">
      {tabs.map((t, i) => (
        <button
          type="button"
          role="tab"
          key={t.id}
          id={"tab-" + t.id}
          aria-selected={value === t.id}
          aria-controls={"panel-" + t.id}
          tabIndex={value === t.id ? 0 : -1}
          onClick={() => onChange(t.id)}
          onKeyDown={(e) => keys(e, i)}
        >
          {t.label}
          {t.count !== undefined && (
            <span className="tab-count">{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
export function TabPanel({ id, value, children }) {
  return (
    <div
      role="tabpanel"
      id={"panel-" + id}
      aria-labelledby={"tab-" + id}
      data-tab={id}
      hidden={value !== id}
    >
      {children}
    </div>
  );
}
// Before submitting, open the tab that holds the first invalid field so the
// browser can focus it and the inline message is visible.
export function revealInvalid(event, select) {
  const form = event.currentTarget.form;
  const bad = [...form.elements].find(
    (el) => el.willValidate && !el.validity.valid,
  );
  const panel = bad?.closest("[role=tabpanel][hidden]");
  if (!panel) return;
  event.preventDefault();
  select(panel.dataset.tab);
  setTimeout(() => form.requestSubmit(), 0);
}

// Amount mask: groups thousands as you type (1,000,000.12) and limits decimals.
// The value passed to onValue stays plain ("1000000.12") so posting and
// validation code never sees the commas.
export function AmountInput({
  value,
  onValue,
  onChange,
  decimals = 2,
  min,
  className = "",
  ...props
}) {
  const ref = useRef(),
    caret = useRef(null);
  const raw = value === undefined || value === null ? "" : String(value);
  // Keep the caret after the same digit when commas are added or removed.
  useLayoutEffect(() => {
    const el = ref.current;
    if (caret.current === null || el !== document.activeElement) return;
    let seen = 0,
      pos = 0;
    while (pos < el.value.length && seen < caret.current)
      if (/[\d.]/.test(el.value[pos++])) seen++;
    el.setSelectionRange(pos, pos);
    caret.current = null;
  });
  useEffect(() => {
    const n = Number(raw);
    ref.current?.setCustomValidity(
      raw !== "" && min !== undefined && n < Number(min)
        ? "Amount must be at least " + groupDigits(String(min))
        : "",
    );
  }, [raw, min]);
  return (
    <input
      {...props}
      ref={ref}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className={("amount-input " + className).trim()}
      placeholder={
        props.placeholder ?? (decimals ? "0." + "0".repeat(decimals) : "0")
      }
      value={groupDigits(raw)}
      onChange={(e) => {
        const before = e.target.value.slice(0, e.target.selectionStart ?? 0);
        caret.current = before.replace(/[^\d.]/g, "").length;
        onValue?.(plainAmount(e.target.value, decimals));
      }}
      onBlur={(e) => {
        // Show the full mask once typing ends: 1,000 → 1,000.00
        // Pad as text: Number() would round very large amounts.
        if (/^\d*\.?\d*$/.test(raw) && /\d/.test(raw) && decimals) {
          const [int, frac = ""] = raw.split(".");
          const fixed = (int || "0") + "." + frac.padEnd(decimals, "0");
          if (fixed !== raw) onValue?.(fixed);
        }
        props.onBlur?.(e);
      }}
    />
  );
}
