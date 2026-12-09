# Pin My Travels

Pin the places you've been and the places you want to go, keep private notes
about each trip, and collect a passport stamp for every country you visit.

Pin My Travels is a small, self-hostable web app. You run it with a Postgres
database and sign people in through your own OpenID Connect provider.

> **Status:** early. Version 0.1 has sign-in, sign-up with invite codes and
> the admin invite page. The map, trip and wish lists, and the passport come in
> the next releases.

## Privacy and safety by design

This is a place for places and dates, nothing more:

- **No identity data.** There are no fields for real names, travel companions,
  addresses or document numbers. People pick a handle; the app asks the
  identity provider for nothing but a subject identifier.
- **No third-party requests.** Map data and fonts are served by the app itself.
- **Invite-only sign-up by default**, so an instance doesn't fill up with
  strangers.

[docs/privacy-and-safety.md](docs/privacy-and-safety.md) lists the rules the
app follows and that contributions must keep.

## Run it

The image is published for amd64 and arm64:

```bash
docker pull ghcr.io/barbosab/pinmytravels:0.1.0
```

You need Postgres 14 or later, an OpenID Connect provider and a reverse proxy
for HTTPS. [docs/self-hosting.md](docs/self-hosting.md) walks through it, with
Docker Compose and Kubernetes examples, and
[docs/configuration.md](docs/configuration.md) lists every setting.

## Develop

```bash
npm install
cp .env.example .env
npm run dev:services   # Postgres and a test OIDC provider, in Docker
npm run dev            # http://localhost:3000
```

Sign in as `traveler@example.com` with password `password`.
[docs/development.md](docs/development.md) has the details.

## License

[MIT](LICENSE)
