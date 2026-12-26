import React from "react";
import { ChevronRight, PanelLeft } from "lucide-react";
import { brand } from "../../documents/brand.js";
import { SearchButton } from "./SearchButton.jsx";

// Bar above every page: menu toggle, page name and search.
// `area` is the application the page belongs to.
export function Header({ title, area, onToggleMenu, onSearch }) {
  return (
    <div className="top">
      <img className="mobile-brand" src={brand.icon} alt={brand.name} />
      <button aria-label="Toggle navigation" onClick={onToggleMenu}>
        <PanelLeft />
      </button>
      <span className="crumb">
        {area} <ChevronRight />
      </span>
      <b>{title}</b>
      <SearchButton onClick={onSearch} />
    </div>
  );
}
