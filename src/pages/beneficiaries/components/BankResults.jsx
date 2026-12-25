import React from "react";
import { Landmark } from "lucide-react";

// Tells live directory data apart from the offline copy and unknown codes.
function detailsText(bank) {
  if (bank.blocked) return "Inactive BIC · Choose another branch";
  if (bank.live) return bank["Bank address"] || "Street address unavailable";
  if (!bank.missing) return "Looking up branch address…";
  return bank.Bank
    ? "Offline directory · Confirm details"
    : "No live match · Enter bank details manually";
}
function statusText({ results, unavailable, busy, total }) {
  if (!results.length)
    return unavailable
      ? "Directory unavailable. Enter a full BIC."
      : "No matches. Check the country or enter a full BIC.";
  if (busy) return "Checking directory…";
  return total + (total === 1 ? " result" : " results");
}

export function BankResults({ bankSearch, onSelect }) {
  const { results, active, page, turnPage } = bankSearch;
  return (
    // Keep the focus in the search box while the list is used.
    <div className="bic-dropdown" onMouseDown={(e) => e.preventDefault()}>
      <div role="listbox" id="bic-options">
        {results.map((bank, i) => (
          <button
            key={bank.SWIFT}
            id={"bic-" + i}
            role="option"
            aria-selected={i === active}
            type="button"
            className="bic-match"
            disabled={!bank.live && !bank.missing}
            onClick={() => onSelect(bank)}
          >
            <Landmark />
            <span>
              <b>{bank.SWIFT}</b> · {bank.Bank || "Code outside local directory"}
              <small>
                {[bank.Branch, bank.City, bank.Country]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
              <small>{detailsText(bank)}</small>
            </span>
          </button>
        ))}
      </div>
      <div className="bic-pages">
        <small role="status">{statusText(bankSearch)}</small>
        {bankSearch.paged && (
          <>
            <button
              type="button"
              disabled={!page}
              onClick={() => turnPage(page - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              disabled={bankSearch.lastPage}
              onClick={() => turnPage(page + 1)}
            >
              Next
            </button>
          </>
        )}
      </div>
    </div>
  );
}
