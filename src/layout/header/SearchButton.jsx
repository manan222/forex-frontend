import React from "react";
import { Search } from "lucide-react";

export function SearchButton({ onClick }) {
  return (
    <button className="search" aria-label="Search" onClick={onClick}>
      <Search />
      <span>Search...</span>
      <kbd>⌘ K</kbd>
    </button>
  );
}
