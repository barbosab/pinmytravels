/**
 * Free text people write (trip titles, notes, wish notes) is screened for
 * details that don't belong in the app: contact details, links, and anything
 * that looks like a document, booking or card number. docs/privacy-and-safety.md
 * explains why. Shared by the browser (for instant feedback) and the server
 * (which enforces it).
 */
export const TITLE_MAX_LENGTH = 80
export const NOTES_MAX_LENGTH = 2000

export type ScreenResult = { ok: true } | { ok: false; reason: string }

const CHECKS: { pattern: RegExp; reason: string }[] = [
  {
    pattern: /[^\s@]+@[^\s@]+\.[a-z]{2,}/i,
    reason: 'Leave out email addresses.',
  },
  {
    pattern: /\bhttps?:\/\/|\bwww\.|\b[a-z0-9-]+\.(com|net|org|io|co|me|ly|app|link|xyz|info|biz)\b/i,
    reason: 'Leave out links and web addresses.',
  },
  {
    // A phone number: a run of at least 8 digits, allowing spaces, dots,
    // dashes and brackets between them, optionally starting with +.
    pattern: /(?:^|[^\w])\+?\(?\d(?:[\s.\-()]{0,2}\d){7,}/,
    reason: 'Leave out phone numbers and other long numbers.',
  },
  {
    // Words people put before a document or booking number.
    pattern:
      /\b(passport|visa|ssn|social security|id card|identity card|driver'?s licen[cs]e|licen[cs]e number|booking (ref|reference|number|code)|confirmation (number|code)|reservation (number|code)|ticket number|record locator|pnr|card number|cvv|iban|account number|routing number)\b/i,
    reason: 'Leave out document, booking and card details.',
  },
  {
    // A code mixing letters and at least four digits, 6 to 20 characters long:
    // the shape of passport, booking and membership numbers.
    pattern: /\b(?=[A-Z0-9]*[A-Z])(?=(?:[A-Z]*\d){4})[A-Z0-9]{6,20}\b/i,
    reason: 'Leave out codes that look like document, booking or card numbers.',
  },
]

// Dates are fine in notes. Removed before the checks so 2024-05-03 or
// 03/05/2024 doesn't read as a phone number.
const DATE_LIKE = /\b\d{4}-\d{1,2}-\d{1,2}\b|\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b/g

export function screenText(text: string): ScreenResult {
  const withoutDates = text.replace(DATE_LIKE, ' ')
  for (const { pattern, reason } of CHECKS) {
    if (pattern.test(withoutDates)) return { ok: false, reason }
  }
  return { ok: true }
}

/** Trim; empty becomes null. Checks length and screening. */
export function cleanText(
  value: string | null | undefined,
  label: string,
  maxLength: number,
): { ok: true; value: string | null } | { ok: false; reason: string } {
  const text = (value ?? '').trim()
  if (!text) return { ok: true, value: null }
  if (text.length > maxLength) {
    return { ok: false, reason: `${label} can be at most ${maxLength} characters.` }
  }
  const screened = screenText(text)
  if (!screened.ok) return { ok: false, reason: `${label}: ${screened.reason}` }
  return { ok: true, value: text }
}
