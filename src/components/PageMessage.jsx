import React from "react";

// A centred message in place of a page, with an optional button as children.
export function PageMessage({ Icon, title, text, children }) {
  return (
    <section className="page-message">
      <Icon />
      <h1>{title}</h1>
      <p>{text}</p>
      {children}
    </section>
  );
}
