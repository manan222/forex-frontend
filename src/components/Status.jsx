import React from "react";

export const status = (s) => <span className={"badge " + s}>{s}</span>;

// The row a table shows when it has nothing to list.
export function EmptyRow({ columns, children = "No records" }) {
  return (
    <tr>
      <td colSpan={columns} className="empty">
        {children}
      </td>
    </tr>
  );
}
