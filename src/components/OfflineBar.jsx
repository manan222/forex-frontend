import React, {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Wifi, WifiOff } from "lucide-react";
import {
  hasInternet,
  isOnline,
  onConnectionChange,
  setOnline,
} from "../services/connection.js";

const CHECK_EVERY = 5000;
const BACK_FOR = 6000; // How long the bar says that the connection is back.

// Stays at the top of every page and dialog while there is no internet, then says
// for a moment that it is back. It
// blocks nothing: a check can be wrong, and a failed save keeps its form open.
export function OfflineBar() {
  const online = useSyncExternalStore(onConnectionChange, isOnline);
  const bar = useRef(null);
  const [shown, setShown] = useState(!online);

  useEffect(() => {
    const lost = () => setOnline(false);
    // Joining a network does not mean it has internet, so check.
    const joined = () => hasInternet();
    window.addEventListener("offline", lost);
    window.addEventListener("online", joined);
    return () => {
      window.removeEventListener("offline", lost);
      window.removeEventListener("online", joined);
    };
  }, []);
  useEffect(() => {
    if (online) {
      const timer = setTimeout(() => setShown(false), BACK_FOR);
      return () => clearTimeout(timer);
    }
    setShown(true);
    const timer = setInterval(hasInternet, CHECK_EVERY);
    return () => clearInterval(timer);
  }, [online]);
  useEffect(() => {
    // The top layer, above an open dialog. See raiseToastLayer.
    if (shown) bar.current?.showPopover?.();
  }, [shown]);

  if (!shown) return null;
  return (
    <div
      ref={bar}
      className={"offline-bar" + (online ? " back" : "")}
      popover="manual"
      role="alert"
    >
      {online ? <Wifi /> : <WifiOff />}
      {online ? "You are back online." : "Internet disconnected. Reconnecting…"}
    </div>
  );
}
