import { randomInt } from 'node:crypto'

// No 0/o, 1/l/i: codes get read aloud and typed from a message.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'
const LENGTH = 12

/** A new random invite code in canonical form (12 lower-case characters). */
export function generateInviteCode(): string {
  let code = ''
  for (let i = 0; i < LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)]
  return code
}

/** Canonical form of a typed or pasted code: lower case, no spaces or hyphens. */
export function normalizeInviteCode(input: string): string {
  return input.toLowerCase().replace(/[\s-]/g, '')
}

/** How a code is shown: groups of four, e.g. abcd-efgh-jkmn. */
export function formatInviteCode(code: string): string {
  return code.match(/.{1,4}/g)?.join('-') ?? code
}
