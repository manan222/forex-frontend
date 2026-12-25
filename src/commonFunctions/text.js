// Compare names the way users do: without regard to case or outer spaces.
export const lower = (text) =>
  String(text ?? "")
    .trim()
    .toLowerCase();
export const sameText = (a, b) => lower(a) === lower(b);
