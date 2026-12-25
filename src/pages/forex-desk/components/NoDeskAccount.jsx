import React from "react";

// Shown above the form while no bank account can hold a desk ticket.
export function NoDeskAccount({ onOpenBanks }) {
  return (
    <div className="desk-notice" role="status">
      <p>
        No active dealer account. In Banks, add an account or edit one and set
        its Use to Desk. You can save tickets after that.
      </p>
      {onOpenBanks && (
        <button type="button" className="outline" onClick={onOpenBanks}>
          Open Banks
        </button>
      )}
    </div>
  );
}
