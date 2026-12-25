import React from "react";
import { CalendarDays } from "lucide-react";
import { dateKey, day } from "../staticData/data.js";

// Page title with today's date and the page's own buttons as children.
export function PageHeading({ title, fast = false, children }) {
  return (
    <header className={"heading" + (fast ? " fast-heading" : "")}>
      <h1>{title}</h1>
      <div className="flex">
        <span className="date">
          <CalendarDays />
          {day(dateKey())}
        </span>
        {children}
      </div>
    </header>
  );
}
