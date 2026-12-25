import React from "react";
import { roleNames } from "../commonFunctions/access.js";

// Initials, name and roles of a user.
export function ProfileBadge({ user }) {
  const roles = roleNames(user).join(", ");
  return (
    <>
      <span className="avatar">
        {(user["First name"] || user.Username || "?")[0]}
        {(user["Last name"] || "")[0]}
      </span>
      <div>
        <b>
          {user["First name"]} {user["Last name"]}
        </b>
        <small data-tooltip={roles}>{roles}</small>
      </div>
    </>
  );
}
