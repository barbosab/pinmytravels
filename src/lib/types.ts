/** What every page knows about the person viewing it. */
export interface Viewer {
  /** Signed in with the identity provider (maybe without an account yet). */
  authenticated: boolean
  user: {
    id: string
    handle: string
    isAdmin: boolean
    /** Country code of where they live, or null. Private to them. */
    homeCountry: string | null
  } | null
}
