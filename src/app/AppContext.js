import { createContext, useContext, useMemo } from "react";

// Shared state and actions, built once in App.jsx. Page containers read them
// with useApp(), so the small components below them only receive plain props.
export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

// Workspace data for a page. In a server session the named lists come from the
// last API load, so a page never shows demo rows while it loads.
export function usePageData(...keys) {
  const { api, data, lists } = useApp();
  return useMemo(
    () =>
      api
        ? {
            ...data,
            ...Object.fromEntries(keys.map((key) => [key, lists[key]])),
          }
        : data,
    [api, data, lists],
  );
}
