import React from "react";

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

