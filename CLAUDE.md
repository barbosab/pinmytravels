# Pin My Travels

A self-hostable web app for pinning places people have been and want to go,
with a passport of country stamps. TanStack Start (React 19, TypeScript,
Vite, Nitro node server), Postgres through Kysely, Tailwind v4, OIDC sign-in
against any provider.

## Hard rules

- **This repository is public and describes only itself.** Code, docs, CI,
  commit messages and PR text never mention any particular deployment, host,
  domain, cluster, cloud account or identity provider instance. Examples use
  `example.com` names. Deployment specifics belong with whoever deploys it.
- **No provider lock-in.** Sign-in works with any standards-compliant OIDC
  provider; storage is plain Postgres. Don't add code that depends on one
  vendor.
- **Privacy and safety rules** in docs/privacy-and-safety.md apply to every
  change: no identity fields, no uploads, no third-party requests, notes
  private, no user-to-user contact.
- Every environment variable is parsed in src/server/config/env.ts and
  documented in docs/configuration.md. Change both together.
- Identity comes only from the session cookie on the server, never from
  request input.
- Released migrations are never edited; add a new one.

## Commands

`npm run dev`, `npm test`, `npm run lint`, `npm run typecheck`,
`npm run build`. Local services: `npm run dev:services` (Postgres on 5433, Dex
on 5556). docs/development.md has the rest.
