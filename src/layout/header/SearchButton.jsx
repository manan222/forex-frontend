import React from "react";
import { Search } from "lucide-react";

const isMac = /mac|iphone|ipad/i.test(navigator.platform);

export function SearchButton({ onClick }) {
  return (
    <button className="search" aria-label="Search" onClick={onClick}>
      <Search />
      <span>Search...</span>
      <kbd>{isMac ? "⌘ K" : "Ctrl K"}</kbd>
    </button>
  );
}
