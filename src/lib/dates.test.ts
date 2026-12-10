import { describe, expect, it } from 'vitest'
import { capitalize, checkTripDates, formatTripDates, isUpcoming, isValidDate, localToday, toMonthStart, toYearStart } from './dates'

describe('dates', () => {
  it('validates real calendar dates', () => {
    expect(isValidDate('2024-02-29')).toBe(true)
    expect(isValidDate('2023-02-29')).toBe(false)
    expect(isValidDate('2024-13-01')).toBe(false)
    expect(isValidDate('24-01-01')).toBe(false)
    expect(isValidDate('1800-01-01')).toBe(false)
  })

  it('turns months into their first day', () => {
    expect(toMonthStart('2024-05')).toBe('2024-05-01')
    expect(toMonthStart('2024-05-17')).toBe('2024-05-01')
    expect(toMonthStart('2024-5')).toBeNull()
  })

  it('turns years into 1 January', () => {
    expect(toYearStart('2015')).toBe('2015-01-01')
    expect(toYearStart(' 2015 ')).toBe('2015-01-01')
    expect(toYearStart('2015-08-14')).toBe('2015-01-01')
    expect(toYearStart('15')).toBeNull()
    expect(toYearStart('1800')).toBeNull()
  })

  it('checks trip dates for each precision', () => {
    expect(checkTripDates({ precision: 'year', start: '2015', end: '2017' })).toEqual({
      valid: true,
      startOn: '2015-01-01',
      endOn: '2017-01-01',
    })
    expect(checkTripDates({ precision: 'year', start: '2017', end: '2015' })).toMatchObject({ valid: false })
    expect(checkTripDates({ precision: 'year', start: 'soon', end: null })).toMatchObject({ valid: false })
    expect(checkTripDates({ precision: 'day', start: '2024-05-03', end: '2024-05-12' })).toEqual({
      valid: true,
      startOn: '2024-05-03',
      endOn: '2024-05-12',
    })
    expect(checkTripDates({ precision: 'month', start: '2023-12', end: '2024-01' })).toEqual({
      valid: true,
      startOn: '2023-12-01',
      endOn: '2024-01-01',
    })
    expect(checkTripDates({ precision: 'day', start: '2024-05-03', end: null })).toMatchObject({ endOn: null })
    expect(checkTripDates({ precision: 'day', start: '', end: null })).toMatchObject({ valid: false })
    expect(checkTripDates({ precision: 'day', start: '2024-05-12', end: '2024-05-03' })).toEqual({
      valid: false,
      reason: 'The trip ends before it starts.',
    })
  })

  it('formats ranges readably', () => {
    expect(formatTripDates('2024-05-03', null, 'day')).toBe('3 May 2024')
    expect(formatTripDates('2024-05-03', '2024-05-12', 'day')).toBe('3 to 12 May 2024')
    expect(formatTripDates('2024-04-28', '2024-05-03', 'day')).toBe('28 Apr to 3 May 2024')
    expect(formatTripDates('2023-12-28', '2024-01-03', 'day')).toBe('28 Dec 2023 to 3 Jan 2024')
    expect(formatTripDates('2024-05-01', null, 'month')).toBe('May 2024')
    expect(formatTripDates('2024-05-01', '2024-07-01', 'month')).toBe('May to Jul 2024')
    expect(formatTripDates('2023-12-01', '2024-01-01', 'month')).toBe('Dec 2023 to Jan 2024')
  })

  it('formats years', () => {
    expect(formatTripDates('2015-01-01', null, 'year')).toBe('2015')
    expect(formatTripDates('2015-01-01', '2015-01-01', 'year')).toBe('2015')
    expect(formatTripDates('2015-01-01', '2017-01-01', 'year')).toBe('2015 to 2017')
    expect(formatTripDates('2015-01-01', null, 'year', true)).toBe('about 2015')
  })

  it('says "about" for dates that are a guess', () => {
    expect(formatTripDates('2024-05-01', null, 'month', true)).toBe('about May 2024')
    expect(formatTripDates('2024-05-03', '2024-05-12', 'day', true)).toBe('about 3 to 12 May 2024')
    expect(formatTripDates('2024-05-03', null, 'day', false)).toBe('3 May 2024')
    expect(capitalize(formatTripDates('2024-05-01', null, 'month', true))).toBe('About May 2024')
  })

  it('knows upcoming from past', () => {
    expect(isUpcoming('2030-01-01', '2026-12-08')).toBe(true)
    expect(isUpcoming('2026-12-08', '2026-12-08')).toBe(false)
    expect(localToday(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})
