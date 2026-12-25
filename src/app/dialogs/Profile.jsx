import React from "react";
import { LogOut } from "lucide-react";
import { useBusy } from "../../components/useBusy.js";
import { ProfileBadge } from "../../components/ProfileBadge.jsx";
import { useApp } from "../AppContext.js";

export function Profile() {
  const { user, signOut } = useApp();
  const [busy, run] = useBusy();
  return (
    <>
      <div className="flex">
        <ProfileBadge user={user} />
      </div>
      <p>
        Demo data is stored in this browser. No real payments are sent. Use
        fictional details only.
      </p>
      <button className="outline" disabled={busy} onClick={() => run(signOut)}>
        <LogOut />
        {busy ? "Signing out…" : "Sign out"}
      </button>
    </>
  );
}
