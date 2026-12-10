# Pin My Travels

Pin the places you've been and the places you want to go, keep private notes
about each trip, and collect a passport stamp for every country you visit.

Pin My Travels is a small, self-hostable web app. You run it with a Postgres
database and sign people in through your own OpenID Connect provider.

> **Status:** 1.0. Sign in with your own identity provider (invite-only by
> default), add trips with the countries and cities you visited, keep a wish
> list, see it all on a world map (zoom into any country you've been to), and
> collect a passport of stamps you can print or share with a link. Add travel
> friends with an invite link and see where your maps overlap. Export or
> delete your data at any time.

## Privacy and safety by design

This is a place for places and dates, nothing more:

- **No identity data.** There are no fields for real names, travel companions,
  addresses or document numbers. People pick a handle; the app asks the
  identity provider for nothing but a subject identifier.
- **No third-party requests.** Map outlines, place search and fonts are all
  served by the app itself.
- **Pins snap to cities.** Places come from a built-in list of cities and
  towns, so nobody can drop a pin on a street address.
- **Notes stay private** and are checked for contact details and document,
  booking or card numbers before they're saved.
- **No way to reach strangers.** There are no messages, comments or user
  search. Friends connect only through a one-time link one hands the other,
  and see countries and years unless each chooses to show more.
- **Invite-only sign-up by default**, so an instance doesn't fill up with
  strangers.

[docs/privacy-and-safety.md](docs/privacy-and-safety.md) lists the rules the
app follows and that contributions must keep.

## Run it

The image is published for amd64 and arm64:

```bash
docker pull ghcr.io/barbosab/pinmytravels:1.8.0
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

[MIT](LICENSE). Country outlines are from [Natural Earth](https://www.naturalearthdata.com/)
(public domain); places are from [GeoNames](https://www.geonames.org/)
([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). See
[src/data/README.md](src/data/README.md).
