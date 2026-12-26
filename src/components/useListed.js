import { useSyncExternalStore } from "react";
import { isApiSession } from "../services/auth.js";
import { isOnline, onConnectionChange } from "../services/connection.js";

const none = [];

// Whether server records are hidden, because there is no internet to read them.
// A demo session has its records in this browser, so it always shows them.
export const useHidden = () =>
  !useSyncExternalStore(onConnectionChange, isOnline) && isApiSession();

// The rows a listing shows: none while they are hidden. Only listings use this.
// Forms keep the full data, so nothing entered is lost.
export function useListed(rows) {
  return useHidden() ? none : rows;
}
