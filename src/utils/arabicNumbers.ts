const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/**
 * Ensures numbers are formatted with standard English/Western digits (0-9) and decimal dot (.).
 * (Function name kept for backwards compatibility across modules.)
 */
export function toArabicDigits(value: string | number): string {
  const str = String(value);
  return str
    .replace(/[٠-٩]/g, (ch) => String(ARABIC_DIGITS.indexOf(ch)))
    .replace(/[٫،]/g, '.');
}

/**
 * Normalizes Arabic-Indic digits (٠-٩) and Arabic comma/separator (٫،,) back to standard ASCII digits and dot for numeric parsing.
 */
export function normalizeNumericInput(raw: string): string {
  return raw
    .replace(/[٠-٩]/g, (ch) => String(ARABIC_DIGITS.indexOf(ch)))
    .replace(/[٫،,]/g, '.')
    .replace(/[^\d.]/g, '');
}

/**
 * Parses an input string (supporting both Arabic and Western digits) into a finite number or null.
 */
export function parseFlexibleNumber(raw: string): number | null {
  const cleaned = normalizeNumericInput(raw.trim());
  if (!cleaned) return null;
  const parts = cleaned.split('.');
  if (parts.length > 2) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Formats a GPA number with fixed decimal places in English digits.
 */
export function formatGpaArabic(value: number, scaleType: 'points' | 'percentage', decimals = 2): string {
  const formatted = value.toFixed(decimals);
  return scaleType === 'percentage' ? `${formatted}%` : formatted;
}

/**
 * Formats an integer in English digits.
 */
export function formatIntArabic(value: number): string {
  return String(Math.round(value));
}

export function formatDateArabic(dateInput: Date | string | number): string {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  const formatted = d.toLocaleString('ar-JO-u-nu-latn', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  return toArabicDigits(formatted);
}
