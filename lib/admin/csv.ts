/** Spreadsheet-safe CSV: UTF-8 BOM (Excel shows Amharic names), CRLF rows, quoted fields. */
export type Cell = string | number | null | undefined;

function cell(v: Cell) {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  let s = String(v);
  // Stop spreadsheet formula injection from user-written text (names, notes).
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: Cell[][]) {
  return "\uFEFF" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
