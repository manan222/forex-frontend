import React from "react";

// Shown above the form while a ticket has no account to choose. `foreign` and
// `settlement` tell which of its two accounts is missing.
export function NoDeskAccount({ foreign, settlement, onOpenBanks }) {
  return (
    <div className="desk-notice" role="status">
      <p>
        {foreign &&
          "No foreign account. In Banks, add an active foreign currency account with its Use set to Desk. "}
        {settlement &&
          "No active settlement account in UGX. In Banks, set Settlement account to Yes on your UGX account. "}
        You can save tickets after that.
      </p>
      {onOpenBanks && (
        <button type="button" className="outline" onClick={onOpenBanks}>
          Open Banks
        </button>
      )}
    </div>
  );
}
