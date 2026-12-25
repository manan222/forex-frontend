import React from "react";
import { ChevronsUpDown } from "lucide-react";
import { Logo } from "../../documents/Letterhead.jsx";
import { ProfileBadge } from "../../components/ProfileBadge.jsx";
import { MenuGroup } from "./MenuGroup.jsx";
import { MenuSkeleton } from "./MenuSkeleton.jsx";

// Navigation grouped by the user's roles, with the profile button below.
export function Sidebar({
  menus,
  loading,
  view,
  pendingCount,
  user,
  onOpen,
  onProfile,
}) {
  return (
    <nav>
      <Logo />
      <div className="navlist">
        {loading && !menus.length ? (
          <MenuSkeleton />
        ) : (
          menus.map((role) => (
            <MenuGroup
              key={role.name}
              role={role}
              view={view}
              pendingCount={pendingCount}
              onOpen={onOpen}
            />
          ))
        )}
      </div>
      <button className="profile" onClick={onProfile}>
        <ProfileBadge user={user} />
        <ChevronsUpDown />
      </button>
    </nav>
  );
}
