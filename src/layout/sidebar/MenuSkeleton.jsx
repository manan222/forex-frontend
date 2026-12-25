import React from "react";

// Shown until the menu is known.
export function MenuSkeleton() {
  return (
    <div className="boot-nav" aria-hidden="true">
      <span className="skeleton" />
      <span className="skeleton short" />
      <span className="skeleton" />
    </div>
  );
}
