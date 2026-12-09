/**
 * Handles are the only name the app shows for a person. They are public
 * (on shared passports, for example), so the sign-up page asks for a
 * nickname rather than a real name. Shared by the client and server.
 */
export const HANDLE_MIN_LENGTH = 3
export const HANDLE_MAX_LENGTH = 24

const PATTERN = /^[a-z0-9](?:[a-z0-9_-]*[a-z0-9])?$/

const RESERVED = new Set([
  'about', 'account', 'admin', 'administrator', 'api', 'auth', 'help', 'invite',
  'login', 'logout', 'map', 'me', 'moderator', 'null', 'official', 'passport',
  'pinmytravels', 'privacy', 'root', 'security', 'settings', 'signin', 'signup',
  'staff', 'support', 'system', 'terms', 'undefined',
])

export function normalizeHandle(input: string): string {
  return input.trim().toLowerCase()
}

export type HandleCheck = { valid: true; handle: string } | { valid: false; reason: string }

export function validateHandle(input: string): HandleCheck {
  const handle = normalizeHandle(input)
  if (handle.length < HANDLE_MIN_LENGTH || handle.length > HANDLE_MAX_LENGTH) {
    return {
      valid: false,
      reason: `Use ${HANDLE_MIN_LENGTH} to ${HANDLE_MAX_LENGTH} characters.`,
    }
  }
  if (!PATTERN.test(handle)) {
    return {
      valid: false,
      reason:
        'Use letters, numbers, hyphens and underscores, starting and ending with a letter or number.',
    }
  }
  if (RESERVED.has(handle)) return { valid: false, reason: 'That handle is reserved.' }
  return { valid: true, handle }
}
