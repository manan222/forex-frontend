import React, { useEffect, useRef } from "react";

const GAP = 8; // Space between the tooltip and its control, and the screen edge.
const DELAY = 350; // Hover time before it shows, so passing over is quiet.

const controlOf = (node) =>
  node instanceof Element
    ? node.closest("[data-tooltip], button[aria-label]")
    : null;

// `data-tooltip` always shows. A button with an aria-label shows it only while
// it has no visible text, e.g. icon buttons and the collapsed sidebar.
function textOf(control) {
  if (control.dataset.tooltip) return control.dataset.tooltip;
  return control.innerText?.trim() ? "" : control.getAttribute("aria-label");
}

// Below the control, or above when there is no room. `data-tooltip-side="right"`
// puts it beside the control.
function place(tip, control) {
  const box = control.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = tip;
  const beside = control.dataset.tooltipSide === "right";
  let left = beside ? box.right + GAP : box.left + (box.width - width) / 2;
  let top = beside ? box.top + (box.height - height) / 2 : box.bottom + GAP;
  if (!beside && top + height > window.innerHeight - GAP)
    top = box.top - height - GAP;
  left = Math.min(left, window.innerWidth - width - GAP);
  tip.style.left = Math.max(GAP, left) + "px";
  tip.style.top = Math.max(GAP, top) + "px";
}

// One tooltip for the whole app. Render it once, see main.jsx. It is a popover
// because dialogs sit in the top layer, above any z-index.
export function TooltipHost() {
  const ref = useRef(null);
  useEffect(() => {
    const tip = ref.current;
    let current = null, // Control under the pointer or with keyboard focus.
      timer = 0,
      tabbing = false;

    function hide() {
      clearTimeout(timer);
      if (current?.getAttribute("aria-describedby") === tip.id)
        current.removeAttribute("aria-describedby");
      if (tip.classList.contains("shown")) tip.hidePopover?.();
      tip.classList.remove("shown");
    }
    function show() {
      const text = current?.isConnected && textOf(current);
      if (!text) return;
      tip.textContent = text;
      tip.classList.add("shown");
      tip.showPopover?.();
      place(tip, current);
      // Screen readers already know the aria-label. Add only other texts.
      if (
        text !== current.getAttribute("aria-label") &&
        !current.hasAttribute("aria-describedby")
      )
        current.setAttribute("aria-describedby", tip.id);
    }
    function enter(control, delay) {
      if (control === current) return;
      hide();
      current = control;
      if (control) timer = setTimeout(show, delay);
    }

    const events = {
      pointerover: (e) =>
        e.pointerType !== "touch" && enter(controlOf(e.target), DELAY),
      // Only for the Tab key: opening a dialog also moves the focus.
      focusin: (e) => tabbing && enter(controlOf(e.target), 0),
      focusout: () => enter(null),
      pointerdown: () => {
        tabbing = false;
        hide();
      },
      keydown: (e) => {
        tabbing = e.key === "Tab";
        if (!tabbing) hide();
      },
      scroll: hide,
    };
    for (const [name, handler] of Object.entries(events))
      document.addEventListener(name, handler, true);
    const leave = () => enter(null);
    document.documentElement.addEventListener("pointerleave", leave);
    window.addEventListener("blur", leave);
    return () => {
      hide();
      for (const [name, handler] of Object.entries(events))
        document.removeEventListener(name, handler, true);
      document.documentElement.removeEventListener("pointerleave", leave);
      window.removeEventListener("blur", leave);
    };
  }, []);
  return (
    <div ref={ref} id="app-tooltip" className="tooltip" role="tooltip" popover="manual" />
  );
}
