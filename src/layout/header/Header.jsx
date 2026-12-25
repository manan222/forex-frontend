import React from "react";
import { ChevronRight, PanelLeft } from "lucide-react";
import { brand } from "../../documents/brand.js";
import { BASE } from "../../commonFunctions/usd.js";
import { SearchButton } from "./SearchButton.jsx";

// Bar above every page: menu toggle, page name and search.
export function Header({ title, onToggleMenu, onSearch }) {
  return (
    <div className="top">
      <img className="mobile-brand" src={brand.icon} alt={brand.name} />
      <button aria-label="Toggle navigation" onClick={onToggleMenu}>
        <PanelLeft />
      </button>
      <span className="crumb">
        Workspace <ChevronRight />
      </span>
      <b>{title}</b>
      <span className="demo">Demo · {BASE} base</span>
      <SearchButton onClick={onSearch} />
    </div>
  );
}
