/**
 * Trip dates. Stored as 'YYYY-MM-DD'. With month precision only the year and
 * month are known, and the stored dates are the 1st of the month; with year
 * precision only the year, and the stored dates are 1 January.
 */
export type DatePrecision = 'day' | 'month' | 'year'

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/

export function isValidDate(value: string): boolean {
  const m = DAY.exec(value)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  if (y < 1900 || y > 2200) return false
  const date = new Date(Date.UTC(y, mo - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
}

/** 'YYYY-MM' (as from <input type="month">) or a full date, as the 1st of its month. */
export function toMonthStart(value: string): string | null {
  const m = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(value)
  if (!m) return null
  const date = `${m[1]}-${m[2]}-01`
  return isValidDate(date) ? date : null
}

/** 'YYYY' (as typed in the year box) or a longer date, as 1 January of its year. */
export function toYearStart(value: string): string | null {
  const m = /^(\d{4})(?:-\d{2}(?:-\d{2})?)?$/.exec(value.trim())
  if (!m) return null
  const date = `${m[1]}-01-01`
  return isValidDate(date) ? date : null
}

export type TripDatesCheck =
  | { valid: true; startOn: string; endOn: string | null }
  | { valid: false; reason: string }

export function checkTripDates(input: {
  precision: DatePrecision
  start: string
  end?: string | null
}): TripDatesCheck {
  const normalize = (v: string) =>
    input.precision === 'year' ? toYearStart(v) : input.precision === 'month' ? toMonthStart(v) : isValidDate(v) ? v : null
  const startOn = normalize(input.start)
  if (!startOn) return { valid: false, reason: 'Enter when the trip started.' }
  let endOn: string | null = null
  if (input.end) {
    endOn = normalize(input.end)
    if (!endOn) return { valid: false, reason: 'The end date is not a valid date.' }
    if (endOn < startOn) return { valid: false, reason: 'The trip ends before it starts.' }
  }
  return { valid: true, startOn, endOn }
}

/** Today in the viewer's time zone, as 'YYYY-MM-DD'. */
export function localToday(now = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** A trip has happened (or is happening) once its start date has come. */
export function isUpcoming(startOn: string, today: string): boolean {
  return startOn > today
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

function parts(date: string) {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return { y, m, d, month: MONTHS[m - 1]! }
}

/**
 * "May 2024", "3 May 2024", "3 to 10 May 2024", "28 Apr to 3 May 2024", "Dec 2023 to Jan 2024",
 * "2015", "2015 to 2017";
 * dates that are a guess (`approximate`) read "about May 2024".
 */
export function formatTripDates(
  startOn: string,
  endOn: string | null,
  precision: DatePrecision,
  approximate = false,
): string {
  const text = formatExact(startOn, endOn, precision)
  return approximate ? `about ${text}` : text
}

/** Text to start a sentence or heading with: "About May 2024". */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function formatExact(startOn: string, endOn: string | null, precision: DatePrecision): string {
  const s = parts(startOn)
  if (precision === 'year') {
    const endYear = endOn ? parts(endOn).y : s.y
    return endYear === s.y ? String(s.y) : `${s.y} to ${endYear}`
  }
  const one = (p: ReturnType<typeof parts>) =>
    precision === 'month' ? `${p.month} ${p.y}` : `${p.d} ${p.month} ${p.y}`
  if (!endOn || endOn === startOn) return one(s)
  const e = parts(endOn)
  if (precision === 'month') {
    if (s.y === e.y && s.m === e.m) return one(s)
    return s.y === e.y ? `${s.month} to ${e.month} ${e.y}` : `${one(s)} to ${one(e)}`
  }
  if (s.y === e.y && s.m === e.m) return `${s.d} to ${e.d} ${e.month} ${e.y}`
  if (s.y === e.y) return `${s.d} ${s.month} to ${e.d} ${e.month} ${e.y}`
  return `${one(s)} to ${one(e)}`
}

/** A timestamp's day, "9 Dec 2026" (in UTC, so server and browser agree). */
export function formatDay(iso: string): string {
  return formatExact(iso.slice(0, 10), null, 'day')
}
