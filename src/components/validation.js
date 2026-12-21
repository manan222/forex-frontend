// Inline validation for every form in the app.
//
// Forms keep native constraints (required, min, type="email" …). When a form is
// submitted with an invalid control, the browser fires `invalid` on it. We
// replace the browser bubble with an inline message under the field, mark the
// control aria-invalid, focus the first problem and announce it. The message
// clears as soon as the value becomes valid.
//
// This is a convenience for the person typing. The server must repeat every
// check before saving, posting or approving anything.

const live = () => {
  let el = document.getElementById("form-announcer");
  if (!el) {
    el = document.createElement("div");
    el.id = "form-announcer";
    el.className = "visually-hidden";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    document.body.append(el);
  }
  return el;
};

const holder = (el) =>
  el.closest("label") ||
  (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) ||
  el.parentElement;

function fieldName(el) {
  const label = el.labels?.[0];
  const text =
    label?.querySelector(".label-text")?.textContent ||
    (label &&
      [...label.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent)
        .join(" ")) ||
    el.getAttribute("aria-label") ||
    el.placeholder ||
    "This field";
  return text.replace(/\*|\(optional\)/g, "").trim() || "This field";
}

export function message(el) {
  const v = el.validity,
    name = fieldName(el);
  if (v.valueMissing)
    return el.tagName === "SELECT"
      ? "Select " + name.toLowerCase()
      : name + " is required";
  if (v.typeMismatch && el.type === "email")
    return "Enter a valid email address";
  if (v.tooShort)
    return name + " must be at least " + el.minLength + " characters";
  if (v.rangeUnderflow) return name + " must be at least " + el.min;
  if (v.rangeOverflow) return name + " must be at most " + el.max;
  if (v.badInput) return "Enter a valid " + name.toLowerCase();
  return el.validationMessage;
}

function mark(el, text) {
  const box = holder(el);
  el.setAttribute("aria-invalid", "true");
  el.setAttribute("aria-description", text);
  box?.setAttribute("data-error", text);
  box?.classList.add("invalid");
}
function clear(el) {
  if (!el.hasAttribute?.("aria-invalid")) return;
  el.removeAttribute("aria-invalid");
  el.removeAttribute("aria-description");
  const box = holder(el);
  box?.removeAttribute("data-error");
  box?.classList.remove("invalid");
}

let batch = null;
export function installValidation(root = document) {
  root.addEventListener(
    "invalid",
    (e) => {
      const el = e.target;
      e.preventDefault(); // Replace the browser bubble with the inline message.
      const text = message(el);
      mark(el, text);
      if (!batch) {
        // First invalid control of this submit: focus and announce it.
        batch = { count: 0 };
        el.focus({ preventScroll: false });
        el.scrollIntoView?.({ block: "center", behavior: "smooth" });
        // A timer, not a microtask: microtasks run between the invalid events
        // of one submit, timers run after all of them.
        setTimeout(() => {
          const n = batch.count;
          live().textContent =
            text +
            (n > 1 ? ". " + (n - 1) + " more fields need attention." : ".");
          batch = null;
        }, 0);
      }
      batch.count++;
    },
    true,
  );
  const recheck = (e) => {
    const el = e.target;
    if (!el.validity || !el.hasAttribute("aria-invalid")) return;
    if (el.validity.valid) clear(el);
    else mark(el, message(el));
  };
  root.addEventListener("input", recheck, true);
  root.addEventListener("change", recheck, true);
}
