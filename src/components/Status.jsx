import React from "react";

export const status = (s) => <span className={"badge " + s}>{s}</span>;

export const NO_RECORDS = "No Records Found";

// The row a table shows when it has nothing to list.
export function EmptyRow({ columns, children = NO_RECORDS }) {
  return (
    <tr>
      <td colSpan={columns} className="empty">
        {children}
      </td>
    </tr>
  );
}
