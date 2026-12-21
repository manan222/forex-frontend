// Tabular CSV download. Cells that start like formulas are quoted as text.
export function csv(name, rows) {
  const body = rows
    .map((row) =>
      row
        .map((value) => {
          let str = String(value ?? "");
          if (/^[\s]*[=+@-]/.test(str) && !/^-[\d,.]+$/.test(str))
            str = "'" + str;
          return '"' + str.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF", body], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "Delta-" + name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
