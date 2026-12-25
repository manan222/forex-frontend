import React, { useEffect, useLayoutEffect, useRef } from "react";
import { groupDigits, plainAmount } from "./amount.js";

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
