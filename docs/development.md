# Development

## Setup

Needs Node 24 or later and Docker.

```bash
npm install
cp .env.example .env
npm run dev:services   # Postgres on port 5433 and Dex on 5556
npm run dev            # http://localhost:3000
```

[dev/docker-compose.yml](../dev/docker-compose.yml) runs Postgres and
[Dex](https://dexidp.io), a small OpenID Connect provider with two test users
(password `password` for both):

| User | Role |
| --- | --- |
| `traveler@example.com` | Administrator (named in `.env.example`'s `ADMIN_SUBJECTS`): signs up without an invite and can make invites. |
| `friend@example.com` | Regular user: needs an invite in the default invite mode. |

Dex keeps no data between restarts; Postgres does. To start over with an empty
database: `docker compose -f dev/docker-compose.yml down -v`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm test` | Unit and database tests (Vitest; the database tests use PGlite, an in-process Postgres) |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm run build` | Production build in `.output/` (server and migrate job) |
| `npm run migrate` | Apply migrations to `DATABASE_URL` |
| `docker build -t pinmytravels .` | Build the container image |

## Layout

```
src/
  routes/          pages and endpoints (TanStack Router file routes)
  components/      shared React components
  lib/             code shared by browser and server
  server/          server-only code
    auth/          OIDC sign-in and the session cookie
    config/        environment variables (docs/configuration.md)
    db/            Kysely client, schema types and migrations
    functions/     server functions the pages call
    invites/ signup/ users/
    places/        the place list and its search (server only)
    travel/        trips and wishes: validation and storage
    passport/      passports and share links
    friends/       friend invite links, friendships and what friends see
    account/       export and account deletion
    middleware.ts  security headers, CSRF check, error handling (wired in src/start.ts)
    rate-limit.ts  in-memory rate limits
  data/            generated geographic data (src/data/README.md)
scripts/           build-geodata.ts
```

## Map and place data

The country outlines, country names and place list are generated from npm
packages by `npm run geodata` and committed (sources and licenses in
[src/data/README.md](../src/data/README.md)). Rerun it after updating
`world-atlas`, `i18n-iso-countries` or `all-the-cities`, and review the diff.

## Database changes

1. Add `src/server/db/migrations/NNNN_description.ts` with `up` (and `down`).
2. List it in `src/server/db/migrations/index.ts`.
3. Update the types in `src/server/db/schema.ts`.

Never change a migration that has been released; add a new one.

## Releasing

1. Set `version` in `package.json` (and `package-lock.json`, via
   `npm version --no-git-tag-version X.Y.Z`) and update the image tags in
   `docs/examples/`.
2. Merge to `main`.
3. Tag and push: `git tag vX.Y.Z && git push origin vX.Y.Z`.

The release workflow checks the tag matches `package.json`, runs CI, publishes
the image and creates the GitHub Release.
