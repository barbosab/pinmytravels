import type { ReactNode } from 'react'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/privacy')({
  head: () => ({ meta: [{ title: 'Privacy · Pin My Travels' }] }),
  component: PrivacyPage,
})

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="space-y-2 text-ink-soft">{children}</div>
    </section>
  )
}

function PrivacyPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-8">
      <div>
        <p className="stamp-title text-sm text-stamp">Privacy</p>
        <h1 className="mt-1 atlas-title">What this app keeps, and who sees it</h1>
        <p className="mt-2 text-ink-soft">
          Pin My Travels is built to hold places and dates, and as little else as possible. This page
          describes how the app works; whoever runs this site decides how it is hosted and backed up.
        </p>
      </div>

      <Section title="What it stores">
        <ul className="list-disc space-y-1 pl-5">
          <li>The handle you choose. Use a nickname, not your real name.</li>
          <li>
            Who you signed in as: an identifier from the sign-in provider. The app asks the provider for
            nothing else, so it never receives your name or email address.
          </li>
          <li>Your trips: countries, cities, dates, and an optional title and notes.</li>
          <li>Your wish list: countries and cities, with optional notes.</li>
          <li>If you set one, your home country (just the country).</li>
          <li>If you share your passport, the secret part of its link.</li>
          <li>
            Who your travel friends are, what you show each of them, and a scrambled copy of any friend invite
            link you've made that hasn't been used yet.
          </li>
        </ul>
      </Section>

      <Section title="What it never stores">
        <p>
          No document, booking or card numbers, no contact details, no photos or uploads, and no street
          addresses: pins snap to cities from a built-in list. Notes and titles are checked for emails, links,
          phone numbers and document-like numbers and refused if they contain them.
        </p>
      </Section>

      <Section title="Who can see what">
        <p>
          Your trips, notes, wish list and home country are visible only to you. There are no messages, comments or
          user search, and nobody can find you by your handle. If you create a passport share link, anyone with it sees your handle and the country and
          year of trips that have ended, never notes, cities, exact dates, your home country, or trips under way
          or still to come. Trips at home get no stamp.
          You can replace the link or stop sharing at any time, and the old link stops working at once.
        </p>
        <p>
          Travel friends connect only through a one-time invite link that one of you gives the other. A friend
          sees the same as a shared passport: the countries and years of your trips that have ended. For each
          friend you can also show the cities on those trips and your wish list (without its notes). Friends
          never see notes, titles, exact dates, your home country, or trips under way or still to come, and
          can't send you anything. Either of you can end the friendship at any time.
        </p>
        <p>
          Whoever runs this site can see what's in its database, as with any web service, and keeps its backups.
        </p>
      </Section>

      <Section title="Other companies">
        <p>
          None. Maps, place search and fonts are all served by this site, so no one else learns what you look
          at or search for. Country outlines are from Natural Earth and places from GeoNames, both bundled
          with the app. The only cookie is the one that keeps you signed in.
        </p>
      </Section>

      <Section title="Your data">
        <p>
          From your account page you can download everything you've added as a file, or delete your account,
          which removes your trips, notes, wish list, friendships and share link right away. Backups kept by whoever runs
          this site expire on their own schedule.
        </p>
      </Section>
    </article>
  )
}
