// Rows added in an open form carry `_new`: they can still be removed, while
// saved rows are only switched off so their history stays.
export const newRow = (row) => ({ ...row, _new: true });
export const withoutMarks = (rows) => rows.map(({ _new, ...row }) => row);

export const patchRow = (rows, index, patch) =>
  rows.map((row, i) => (i === index ? { ...row, ...patch } : row));
export const removeRow = (rows, index) => rows.filter((_, i) => i !== index);

export const isActive = (row) => row.Status !== "Inactive";
