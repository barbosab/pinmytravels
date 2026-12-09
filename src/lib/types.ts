/** What every page knows about the person viewing it. */
export interface Viewer {
  /** Signed in with the identity provider (maybe without an account yet). */
  authenticated: boolean
  user: { id: string; handle: string; isAdmin: boolean } | null
}
