import React, { useEffect, useRef } from "react";
import { routeOf } from "../../routes/index.js";

// One page in the sidebar. `badge` is a count, hidden when it is zero. The
// label shows as a tooltip while the sidebar is collapsed.
export function MenuItem({ item, active, badge, onOpen }) {
  const { Icon } = routeOf(item.index);
  const ref = useRef();
  // The menu can be longer than the screen. Keep the open page in view.
  useEffect(() => {
    if (active) ref.current.scrollIntoView({ block: "nearest" });
  }, [active]);
  return (
    <button
      ref={ref}
      aria-label={item.label + (badge > 0 ? " · " + badge + " waiting" : "")}
      data-tooltip-side="right"
      className={active ? "active" : ""}
      onClick={() => onOpen(item.index)}
    >
      <Icon />
      <span>{item.label}</span>
      {badge > 0 && <em>{badge}</em>}
    </button>
  );
}
