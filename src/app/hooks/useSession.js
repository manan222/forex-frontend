import { useEffect, useRef, useState } from "react";
import {
  canSignIn,
  currentApiUser,
  currentSession,
  dropStaleSession,
  restoreSession,
  signOut,
} from "../../services/auth.js";
import { API_SESSION_KEY, AUTH_EXPIRED_EVENT } from "../../services/api.js";
import { messages } from "../../services/apiErrors.js";
import { notifyError, notifySuccess } from "../../components/notify.js";
import { LOGIN_PATH } from "../../routes/index.js";

// Who is signed in. `onExpired` resets the workspace after the API reports 401.
export function useSession(data, onExpired) {
  const [username, setUsername] = useState(() => {
      dropStaleSession();
      return currentSession();
    }),
    [profile, setProfile] = useState(currentApiUser),
    [ready, setReady] = useState(false);
  const expiredHandler = useRef(onExpired);
  expiredHandler.current = onExpired;
  const serverSession = useRef(false);
  serverSession.current = !!profile;

  function leave() {
    setProfile(null);
    setUsername("");
    history.replaceState(null, "", LOGIN_PATH);
  }

  // api.js clears browser storage on a 401 and raises this event.
  useEffect(() => {
    function expired() {
      expiredHandler.current();
      leave();
      notifyError(messages.sessionExpired);
    }
    window.addEventListener(AUTH_EXPIRED_EVENT, expired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, expired);
  }, []);

  // Signing out in one tab, or clearing the storage, signs out the others.
  useEffect(() => {
    function changed(e) {
      if (e.storageArea !== localStorage || !serverSession.current) return;
      if (e.key !== null && e.key !== API_SESSION_KEY) return;
      if (localStorage.getItem(API_SESSION_KEY)) return;
      expiredHandler.current();
      leave();
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);

  // After a refresh, rebuild the menu from the stored server session.
  useEffect(() => {
    let live = true;
    restoreSession()
      .then((restored) => {
        if (!live || !restored) return;
        setProfile(restored);
        setUsername(restored.Username);
      })
      .catch((err) => notifyError(err.message))
      .finally(() => {
        if (live) setReady(true);
      });
    return () => {
      live = false;
    };
  }, []);

  const matches =
    profile?.Username &&
    username &&
    profile.Username.toLowerCase() === String(username).toLowerCase();
  const current = matches
    ? profile
    : data.Users.find((u) => u.Username === username && canSignIn(u));

  return {
    ready,
    username,
    current,
    userId: current?.id || current?.userId || 0,
    enter(name) {
      setUsername(name);
      setProfile(currentApiUser());
    },
    async exit() {
      await signOut();
      leave();
      notifySuccess("Signed out");
    },
  };
}
