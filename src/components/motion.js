import { raiseToastLayer } from "./ToastHost.jsx";

const CLOSE_TIME = 200; // A little longer than dialog-out in style.css.

const lessMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// React removes a closed dialog at once, so a copy of it plays the closing
// animation. The copy is a popover: it stays above the page like the dialog
// did, but takes no focus and blocks no clicks.
let leaving = null;

function removeCopy() {
  clearTimeout(leaving?.timer);
  leaving?.copy.remove();
  leaving = null;
}

// Call it while the dialog is still in the page.
export function animateClose(dialog) {
  removeCopy();
  if (!dialog.showPopover || !dialog.open || lessMotion()) return;
  const copy = dialog.cloneNode(true);
  copy.removeAttribute("open");
  copy.removeAttribute("data-swap");
  copy.setAttribute("popover", "manual");
  copy.setAttribute("aria-hidden", "true");
  copy.inert = true;
  copy.classList.add("dialog-leaving");
  document.body.append(copy);
  copy.showPopover();
  copy.scrollTop = dialog.scrollTop;
  leaving = { copy, timer: setTimeout(removeCopy, CLOSE_TIME) };
  raiseToastLayer(); // A "saved" message must stay above the copy.
}

// True when a dialog closed just now and the next one takes its place, e.g.
// the spinner and its form. The closing animation is then dropped.
export function replacesDialog() {
  const replaced = !!leaving;
  removeCopy();
  return replaced;
}
