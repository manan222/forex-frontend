import React, { useEffect } from "react";
import { Slide, ToastContainer } from "react-toastify";

// Native modal dialogs sit in the top layer. Re-open the toast popover after
// them so notifications stay visible without closing the modal.
export function raiseToastLayer() {
  if (!HTMLElement.prototype.showPopover) return;
  const offline = document.querySelector(".offline-bar:popover-open");
  if (offline) {
    offline.hidePopover();
    offline.showPopover();
  }
  const root = document.querySelector(".Toastify");
  if (!root) return;
  if (!root.hasAttribute("popover")) root.setAttribute("popover", "manual");
  try {
    if (root.matches(":popover-open")) root.hidePopover();
    root.showPopover();
  } catch {
    // Keep the in-flow toast container when the top layer is unavailable.
  }
}

export function ToastHost() {
  useEffect(() => {
    raiseToastLayer();
    const observer = new MutationObserver((records) => {
      const dialogOpened = records.some(
        (record) =>
          record.type === "attributes" &&
          record.target instanceof HTMLDialogElement &&
          record.target.open,
      );
      const toastShown =
        document.querySelector("dialog[open]") &&
        records.some((record) =>
          [...record.addedNodes].some(
            (node) =>
              node instanceof Element &&
              (node.matches(".Toastify, .Toastify__toast") ||
                node.querySelector(".Toastify__toast")),
          ),
        );
      if (dialogOpened || toastShown) raiseToastLayer();
    });
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    return () => observer.disconnect();
  }, []);
  return (
    <ToastContainer
      position="top-right"
      newestOnTop
      limit={3}
      theme="light"
      transition={Slide}
      closeOnClick
      pauseOnHover
      draggable={false}
    />
  );
}
