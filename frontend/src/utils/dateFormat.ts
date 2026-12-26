/**
 * Shared date formatting & parsing utilities for Swaramayi CRM.
 * Storage/API/filter logic remains YYYY-MM-DD / ISO 8601;
 * UI display, prints, and exports use dd-mm-yyyy.
 */

const MONTH_SHORT: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

/**
 * Parses common date inputs (Date, ISO string, YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, "05 Dec 2026")
 * into a local Date object (or null if invalid).
 */
export function parseFlexibleDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value;
  }

  const raw = String(value).trim();
  if (!raw || raw === 'N/A' || raw === 'TBD' || raw === '-') return null;

  // Exact YYYY-MM-DD -> construct as local midnight to avoid UTC off-by-one shifts
  const isoDateOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDateOnly) {
    const y = Number(isoDateOnly[1]);
    const m = Number(isoDateOnly[2]) - 1;
    const d = Number(isoDateOnly[3]);
    const dt = new Date(y, m, d);
    return isNaN(dt.getTime()) ? null : dt;
  }

  // DD-MM-YYYY or DD/MM/YYYY (optionally with trailing time)
  const dmyMatch = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+(.+))?$/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]) - 1;
    const y = Number(dmyMatch[3]);
    const dt = new Date(y, m, d);
    if (dmyMatch[4]) {
      const timeMatch = dmyMatch[4].match(/(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
      if (timeMatch) {
        let hrs = Number(timeMatch[1]);
        const mins = Number(timeMatch[2]);
        const ampm = timeMatch[3]?.toUpperCase();
        if (ampm === 'PM' && hrs < 12) hrs += 12;
        if (ampm === 'AM' && hrs === 12) hrs = 0;
        dt.setHours(hrs, mins, 0, 0);
      }
    }
    return isNaN(dt.getTime()) ? null : dt;
  }

  // "05 Dec 2026" or "05 Dec, 2026"
  const dMonY = raw.match(/^(\d{1,2})\s+([A-Za-z]{3}),?\s+(\d{4})(.*)$/);
  if (dMonY) {
    const mon = MONTH_SHORT[dMonY[2].toLowerCase()];
    if (mon !== undefined) {
      const dt = new Date(Number(dMonY[3]), mon, Number(dMonY[1]));
      return isNaN(dt.getTime()) ? null : dt;
    }
  }

  const parsed = new Date(raw);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats any valid date value into "dd-mm-yyyy".
 */
export function formatDateDDMMYYYY(value: unknown, fallback: string = ''): string {
  const dt = parseFlexibleDate(value);
  if (!dt) return fallback;
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

/**
 * Formats any valid date/time value into "dd-mm-yyyy, hh:mm AM/PM".
 */
export function formatDateTimeDDMMYYYY(value: unknown, fallback: string = ''): string {
  const dt = parseFlexibleDate(value);
  if (!dt) return fallback;
  const datePart = formatDateDDMMYYYY(dt);
  const timePart = dt.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

/**
 * Converts a "dd-mm-yyyy" (or ISO) string into "yyyy-mm-dd" for storage/input values.
 */
export function parseToISODate(value: unknown): string {
  const dt = parseFlexibleDate(value);
  if (!dt) return '';
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Returns today's date formatted as "dd-mm-yyyy".
 */
export function getTodayDDMMYYYY(): string {
  return formatDateDDMMYYYY(new Date());
}
