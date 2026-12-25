// The rows of a list except `record`, for "must be unique" checks: a record
// never clashes with itself. Demo records have no id and match by reference.
export const othersOf = (list, record) =>
  (list || []).filter(
    (row) => row !== record && !(record?.id && row.id === record.id),
  );
