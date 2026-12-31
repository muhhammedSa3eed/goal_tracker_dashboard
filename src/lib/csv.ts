export type CsvValue = string | number | boolean | Date | null;

function toCell(value: CsvValue): string {
  if (value === null) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value !== "string") return String(value);
  // Spreadsheets run text starting with these as a formula; a leading quote
  // keeps it text.
  const safe = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** RFC 4180 CSV with a byte order mark, so Excel reads Arabic correctly. */
export function toCsv(headers: string[], rows: CsvValue[][]): string {
  return (
    "\uFEFF" +
    [headers, ...rows].map((row) => row.map(toCell).join(",") + "\r\n").join("")
  );
}
