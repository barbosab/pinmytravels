# Self-hosting

Pin My Travels is one container plus a Postgres database. You bring:

- **Postgres 14 or later.** The app creates its own tables.
- **An OpenID Connect provider** that supports the Authorization Code flow,
  such as Keycloak, Authentik, Authelia, Zitadel, Dex, Auth0 or Okta.
- **A reverse proxy or load balancer for HTTPS** in front of the container.

## Images

Images are published to GitHub Container Registry for `linux/amd64` and
`linux/arm64`:

| Tag | Meaning |
| --- | --- |
| `ghcr.io/barbosab/pinmytravels:1.2.3` | One release. Pin this in production. |
| `ghcr.io/barbosab/pinmytravels:1.2` | Latest patch release of 1.2. |
| `ghcr.io/barbosab/pinmytravels:1` | Latest release of 1.x. |
| `ghcr.io/barbosab/pinmytravels:latest` | Latest release. |

Every release is listed on the
[GitHub releases page](https://github.com/barbosab/pinmytravels/releases) with
its notes. The container runs as an unprivileged user (uid 1000), listens on
port 3000 and answers `GET /healthz` with `ok` without touching the database.

## 1. Register a client with your provider

Create an OpenID Connect client for the app:

| Setting | Value |
| --- | --- |
| Client type | Confidential (with a secret) or public. Both work; the app always uses PKCE. |
| Grant | Authorization Code |
| Redirect URI | `https://<your host>/auth/callback` |
| Post-logout redirect URI | `https://<your host>/` |
| Scopes | `openid` is enough |

The app uses only the `sub` claim, which identifies the person. It doesn't ask
for or store names or email addresses. If your provider has no logout
endpoint, signing out ends the app's session only.

Whoever can sign in through this client can reach the sign-up page. Use the
provider's own settings (self-registration on or off, email verification,
brute-force protection) together with `SIGNUP_MODE` to decide who gets in.

## 2. Create the database

```sql
create user pinmytravels with password '<a strong password>';
create database pinmytravels owner pinmytravels;
```

## 3. Configure and start

Set at least `PUBLIC_URL`, `DATABASE_URL`, `SESSION_SECRET`, `OIDC_ISSUER`,
`OIDC_CLIENT_ID` (and `OIDC_CLIENT_SECRET` for a confidential client).
[configuration.md](configuration.md) lists every setting.

- **Docker Compose:** [examples/docker-compose.yml](examples/docker-compose.yml)
  runs the app and Postgres together.
- **Kubernetes:** [examples/kubernetes/](examples/kubernetes/) has a
  Deployment, Service, Ingress and migration Job to adapt.

## 4. Make yourself an administrator

In the default invite mode only administrators can sign up without an invite.
See [Finding an administrator's subject](configuration.md#finding-an-administrators-subject).
Once you have an account, open **Invites** in the header to create invite
links for other people.

## Database migrations

Each release may add database migrations. Apply them before the new version
serves traffic, in one of two ways:

- **`MIGRATE_ON_START=true`**: the server applies pending migrations when it
  first connects. Simple, and fine for a single instance.
- **The migrate job**: run the same image with a different command, then start
  the new version:

  ```bash
  docker run --rm -e DATABASE_URL=... ghcr.io/barbosab/pinmytravels:1.2.3 \
    node .output/jobs/migrate.mjs
  ```

  It needs only `DATABASE_URL`, applies what's pending, and exits non-zero on
  failure. Running it again is harmless.

Migrations only move forward. To roll back a release, restore a backup taken
before the upgrade, or keep running the newer version.

## Upgrading

1. Read the release notes.
2. Back up the database.
3. Apply migrations (above).
4. Change the image tag and restart.

## Backups

All data lives in Postgres. Back it up as you would any database, for
example with a nightly `pg_dump`:

```bash
pg_dump --format=custom "$DATABASE_URL" > pinmytravels-$(date +%F).dump
```

Test a restore now and then. `SESSION_SECRET` is not data: losing it only
signs everyone out.

## Reverse proxy notes

- Serve the app over HTTPS and set `PUBLIC_URL` to the `https://` address.
  Session cookies are marked Secure when it is, and server calls from pages
  on any other origin are refused.
- Set `TRUST_PROXY=true` when your proxy sets `X-Forwarded-For` to the real
  client address (most do: Traefik, nginx with `real_ip`, Caddy). Rate limits
  then count per visitor instead of per proxy.
- The app can live at the root of a host only, not under a path prefix.
- The app sends its own security headers, including a Content-Security-Policy
  that allows nothing but the app's own origin. If your proxy adds headers,
  don't loosen these.

## Running more than one instance

The app keeps no state of its own besides Postgres, so you can run several
copies behind a load balancer. Rate limits are counted in each copy's memory,
so with N copies each limit is effectively N times higher.
