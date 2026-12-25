import React from "react";
import { VIEW } from "../../app/views.js";
import { MenuItem } from "./MenuItem.jsx";

// The pages one role can open, under the name of the role.
export function MenuGroup({ role, view, pendingCount, onOpen }) {
  return (
    <>
      <h4>{role.name}</h4>
      {role.items.map((item) => (
        <MenuItem
          key={item.index}
          item={item}
          active={view === item.index}
          badge={item.index === VIEW.approvals ? pendingCount : 0}
          onOpen={onOpen}
        />
      ))}
    </>
  );
}
