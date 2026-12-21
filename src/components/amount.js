// Amount mask helpers shared by AmountInput and tests.
export const groupDigits = (raw) => {
  if (raw === undefined || raw === null || raw === "") return "";
  const [int, frac] = String(raw).split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return frac === undefined ? grouped : grouped + "." + frac;
};
export function plainAmount(text, decimals = 2) {
  let s = String(text).replace(/[^\d.]/g, "");
  const dot = s.indexOf(".");
  if (dot >= 0)
    s =
      decimals > 0
        ? s.slice(0, dot + 1) +
          s
            .slice(dot + 1)
            .replace(/\./g, "")
            .slice(0, decimals)
        : s.slice(0, dot);
  return s.replace(/^0+(?=\d)/, "");
}
