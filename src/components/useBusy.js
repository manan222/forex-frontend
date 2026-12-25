import { useRef, useState } from "react";

// Run one save at a time. The ref blocks a second click that lands before React
// has re-rendered the disabled button, which would otherwise post twice.
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  async function run(task) {
    if (locked.current) return undefined;
    locked.current = true;
    setBusy(true);
    try {
      return await task();
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return [busy, run];
}
