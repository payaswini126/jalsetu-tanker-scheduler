/**
 * Datetimes are stored as UTC 'YYYY-MM-DD HH:MM:SS' strings so the same code
 * works on MySQL DATETIME columns and SQLite TEXT columns.
 */
export function toDb(date: Date = new Date()): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

export function fromDb(value: string | Date | null | undefined): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  return new Date(value.replace(' ', 'T') + 'Z').toISOString();
}

export function toDateOnly(value: string | Date): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}
