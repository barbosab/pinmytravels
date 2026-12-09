import { createFileRoute, notFound } from '@tanstack/react-router'
import { Passport } from '../../components/Passport'
import { getSharedPassportFn } from '../../server/functions/passport'

/** A shared passport: anyone with the link, no sign-in. */
export const Route = createFileRoute('/p/$token')({
  loader: async ({ params }) => {
    const passport = await getSharedPassportFn({ data: { token: params.token } })
    if (!passport) throw notFound()
    return passport
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `@${loaderData.handle}'s passport · Pin My Travels` : 'Pin My Travels' },
      { name: 'robots', content: 'noindex, nofollow' },
      { name: 'referrer', content: 'no-referrer' },
    ],
  }),
  component: SharedPassport,
})

function SharedPassport() {
  const passport = Route.useLoaderData()
  return (
    <section className="space-y-8">
      <div className="no-print text-center">
        <h1 className="text-3xl font-bold">@{passport.handle}'s passport</h1>
        <p className="mt-1 text-ink-soft">
          {passport.countryCount} {passport.countryCount === 1 ? 'country' : 'countries'} and counting.
        </p>
      </div>
      <Passport passport={passport} />
    </section>
  )
}
