# Privacy and safety rules

Pin My Travels holds where people have been and when. That is personal, so the
app collects as little as it can and gives nobody a way to use it against the
people on it. These rules apply to every change.

## What the app stores

- Places (countries and cities from a built-in list) and dates.
- Private notes about trips and wishes.
- A handle the person chooses.
- Optionally, a home country (a country, never a city or address). It colors
  their own map and is never shown to anyone else.
- The identity provider's issuer and subject (`sub`), to recognize them at sign-in.

## What it never stores or asks for

- Real names, email addresses or phone numbers. The app requests only the
  `openid` scope by default and reads only `sub`.
- Passport, visa, ID or booking numbers, or any document details.
- Names of travel companions.
- Street addresses or exact coordinates: pins snap to cities.
- Uploaded files or photos. Photos carry location data, and uploads invite
  pictures of real documents.

## How it behaves

- **No third-party requests.** Map data, fonts and scripts come from the app
  itself. Nobody else learns who visits or what they search for.
- **Notes stay private.** They are never shown to anyone but their author.
- **Free text is screened.** Trip titles, notes and wish notes are checked
  (src/lib/text-screening.ts) for email addresses, links, phone numbers and
  anything that looks like a document, booking or card number, and refused
  with an explanation. The browser warns as you type; the server enforces it.
- **Places come from a built-in list.** The server looks a chosen place up by
  id and stores its own copy of the name and location; it never takes
  coordinates from the browser.
- **Nothing is public by default.** Sharing a passport is opt-in per person
  and uses an unguessable link (128 random bits) that can be replaced or
  turned off at any time, which stops the old link at once. A shared passport
  shows the handle and the country and year of each trip that has ended:
  never notes, titles, cities, exact dates, the home country, or trips under
  way or to come. Trips at home get no stamp, so the home country isn't
  named there.
  Stamp designs are seeded from country, year and order, not the date, so
  they can't be worked back to one. Shared pages ask search engines not to
  index them and send no referrer.
- **The passport is a keepsake.** It carries no name, photo or document
  number, and says on it that it is not a travel document.
- **No contact between users.** No messages, comments, user search or
  directory: a scam needs a way to reach people, and the app offers none.
- **Friends only by a link you hand over.** Two people become travel friends
  only when one makes a one-time invite link (128 random bits, stored as a
  hash, expiring after 7 days) and gives it to the other outside the app, and
  the other accepts it. Nobody can be found or added by handle. A friend sees
  what a shared passport shows, the countries and years of trips that have
  ended, and, only if the owner turns them on for that friend, the cities on
  those trips and the wish list without its notes. Never notes, titles, exact
  dates, the home country, or trips under way or to come. Either friend can
  end the friendship at any time, for both at once. Friends get no
  notifications and can't send each other anything.
- **Invite-only sign-up by default.**
- **People can export and delete what they have added.** The account page
  downloads everything as JSON, and deleting an account removes it with its
  trips, places, notes, wishes, friendships, friend invites and share link at
  once.
- **The browser enforces "no third parties".** A Content-Security-Policy
  allows scripts, styles, images, workers and requests from the app's own
  origin only.
- **Abuse limits.** Writes, searches, sign-ins, sign-ups, exports, friend
  invite links and shared passport views are rate-limited, and server calls from other sites are
  refused.
- **Errors don't leak internals.** Unexpected server errors are logged and
  shown to people as a generic message.

If a feature needs to break one of these rules, open an issue to discuss it
first.
