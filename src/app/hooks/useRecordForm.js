import { useApp } from "../AppContext.js";
import { replaceRecord } from "../records.js";

// Add and edit on a listing page. `key` names the list, e.g. "Banks".
export function useRecordForm(key) {
  const { api, data, lists, load, show, setList, update } = useApp();

  // Open the form in a dialog. `read` returns the record to edit, {} for a new
  // one. The dialog shows a spinner meanwhile. `read` should wrap requests the
  // form can do without, see optional.js: it stays closed only if `read` fails.
  async function open(title, read, { wide = true } = {}) {
    const row = await load(read, { title, wide });
    if (row) show({ row });
  }

  // Put a saved record in the list and close the form. `opened` is the row the
  // form was opened with. `also(rows, current)` returns other data to change.
  function store(opened, saved, message, { also, keepOpen = false } = {}) {
    const rows = replaceRecord((api ? lists : data)[key] || [], opened, saved);
    if (api) setList(key, rows);
    update(
      (current) => ({ [key]: rows, ...also?.(rows, current) }),
      message,
      keepOpen,
    );
  }
  return { open, store };
}
