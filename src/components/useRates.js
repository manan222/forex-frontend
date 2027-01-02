import { useEffect, useState } from "react";

// Read exchange rates for a component. `key` names what is read: a new key
// reads again and an empty one reads nothing. An answer for an older key is
// ignored, so a slow reply never shows under another currency.
export function useRates(key, read) {
  const [answer, setAnswer] = useState({});
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!key) return;
    let current = true;
    read().then(
      (value) => current && setAnswer({ key, value }),
      (error) => current && setAnswer({ key, error }),
    );
    return () => {
      current = false;
    };
  }, [key, tries]);
  const { value, error } = answer.key === key ? answer : {};
  return {
    value,
    error,
    retry() {
      setAnswer({});
      setTries(tries + 1);
    },
  };
}
