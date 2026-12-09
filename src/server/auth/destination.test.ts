import { describe, expect, it } from 'vitest'
import { safeDestination } from './destination'

describe('safeDestination', () => {
  it('keeps same-site paths with query and hash', () => {
    expect(safeDestination('/signup?invite=abc#x')).toBe('/signup?invite=abc#x')
  })

  it.each([undefined, '', 'https://evil.example/', '//evil.example', '/\\evil.example', 'javascript:alert(1)'])(
    'turns %j into /',
    (input) => {
      expect(safeDestination(input)).toBe('/')
    },
  )
})
