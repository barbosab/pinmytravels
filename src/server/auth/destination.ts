/**
 * A same-site path to return to after sign-in, or '/' for anything else.
 * Stops the returnTo parameter from sending people to another site.
 */
export function safeDestination(path: string | undefined): string {
  if (!path?.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) return '/'
  const base = 'https://app.invalid'
  if (!URL.canParse(path, base)) return '/'
  const url = new URL(path, base)
  if (url.origin !== base) return '/'
  return url.pathname + url.search + url.hash
}
