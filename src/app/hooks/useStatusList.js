import { useEffect, useRef, useState } from "react";
import { notifyError } from "../../components/notify.js";
import { useApp } from "../AppContext.js";

// Reads a server list again for the status tab the user chooses. `key` is the
// list and `read(status)` requests it. The list also filters what it holds, so a
// record saved with another status leaves the tab. The chosen status is kept as
// `<key>Status`, for a save that reads the list again.
export function useStatusList(key, read) {
  const { api, setList } = useApp();
  const [filtering, setFiltering] = useState(false);
  const request = useRef(0); // Number of the last request.
  // Leaving the page drops an answer that is still on its way.
  // The page opens on All again.
  useEffect(
    () => () => {
      request.current++;
      setList(key + "Status", "");
    },
    [],
  );

  async function readStatus(status) {
    if (!api) return;
    const number = ++request.current;
    setList(key + "Status", status);
    setFiltering(true);
    let rows = [];
    try {
      rows = await read(status);
    } catch (err) {
      if (number === request.current) notifyError(err.message);
    }
    if (number !== request.current) return; // Another tab was chosen since.
    setList(key, rows);
    setFiltering(false);
  }
  return [filtering, readStatus];
}
