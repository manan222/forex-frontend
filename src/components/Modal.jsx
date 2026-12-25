import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { raiseToastLayer } from "./ToastHost.jsx";

// When one dialog replaces another, e.g. the spinner by its form, only the
// content fades in. Animating the backdrop again would flash the page.
let closedAt = -Infinity;

export function Modal({ title, close, children, wide }) {
  let ref = useRef();
  useEffect(() => {
    let el = ref.current;
    if (performance.now() - closedAt < 100) el.dataset.swap = "";
    el.showModal();
    raiseToastLayer();
    return () => {
      el.close();
      closedAt = performance.now();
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
