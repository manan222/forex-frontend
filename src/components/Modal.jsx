import React, { useLayoutEffect, useRef } from "react";
import { X } from "lucide-react";
import { animateClose, replacesDialog } from "./motion.js";
import { clearSuccess } from "./notify.js";
import { raiseToastLayer } from "./ToastHost.jsx";

export function Modal({ title, close, children, wide }) {
  let ref = useRef();
  // A layout effect, so its cleanup runs before React removes the dialog.
  useLayoutEffect(() => {
    let el = ref.current;
    // Only the content fades in then: a new backdrop would flash the page.
    if (replacesDialog()) el.dataset.swap = "";
    else clearSuccess();
    el.showModal();
    raiseToastLayer();
    return () => {
      animateClose(el);
      el.close();
    };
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
