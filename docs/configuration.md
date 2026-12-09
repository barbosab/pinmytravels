# Configuration

Pin My Travels reads its settings from environment variables. Nothing is baked
into the image. An empty value counts as unset.

The server checks its settings when it loads. If any is wrong, it logs every
problem and fails all requests, health checks included, so the container
never looks healthy with a broken configuration.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PUBLIC_URL` | in production | `http://localhost:3000` | The address people use to reach the app, such as `https://travels.example.com`. Sign-in redirects are built from it. When it starts with `https://`, cookies are marked Secure. |
| `DATABASE_URL` | yes | | Postgres connection string, such as `postgres://user:password@host:5432/pinmytravels`. Add `?sslmode=require` for TLS. |
| `SESSION_SECRET` | in production | a development value | At least 32 characters, used to encrypt and sign session cookies. Generate with `openssl rand -hex 32`. Changing it signs everyone out. |
| `OIDC_ISSUER` | yes | | Your identity provider's issuer URL. The app reads `<issuer>/.well-known/openid-configuration` and checks that the issuer it states matches. |
| `OIDC_CLIENT_ID` | yes | | The client ID registered with your provider. |
| `OIDC_CLIENT_SECRET` | no | | The client secret for a confidential client. Leave unset for a public client; PKCE protects the sign-in either way. |
| `OIDC_SCOPES` | no | `openid` | Extra scopes to request. The app only uses the `sub` claim, so it needs nothing beyond `openid`. |
| `SIGNUP_MODE` | no | `invite` | `invite`: a new person needs an invite code from an administrator. `open`: anyone who can sign in with your provider can create an account. |
| `ADMIN_SUBJECTS` | no | | Comma-separated `sub` values of administrators. They can sign up without an invite and create and revoke invites. |
| `MIGRATE_ON_START` | no | `false` | `true` applies database migrations when the server first connects. Convenient for a single instance; with several, run the migrate job instead (see [self-hosting](self-hosting.md#database-migrations)). |
| `TRUST_PROXY` | no | `false` | `true` takes each visitor's address from the `X-Forwarded-For` header your reverse proxy sets, for rate limits. Turn it on behind a proxy that replaces (not just appends to) that header; otherwise every visitor looks like the proxy, and per-address limits are shared by everyone. |
| `PORT` | no | `3000` | Port the server listens on. |
| `HOST` | no | `0.0.0.0` in the image | Address the server listens on. |

## Finding an administrator's subject

The `sub` value depends on your provider. Many admin consoles show it as the
user's ID. If yours doesn't, start the server without `ADMIN_SUBJECTS`, sign
in, and open the "Setting up this server?" note under the sign-up form: it
shows the subject you signed in with. Put that in `ADMIN_SUBJECTS`, restart,
and reload the page. Administrators can sign up without an invite, so the
first one can create an account even in invite mode.
