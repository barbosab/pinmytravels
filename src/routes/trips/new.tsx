import { createFileRoute } from '@tanstack/react-router'
import { PageCard } from '../../components/PageCard'
import { TripForm } from '../../components/TripForm'
import { isCountryCode } from '../../lib/countries'
import { requireAccount } from '../../lib/guards'

export const Route = createFileRoute('/trips/new')({
  validateSearch: (search: Record<string, unknown>): { country?: string } => ({
    country: typeof search.country === 'string' && isCountryCode(search.country) ? search.country : undefined,
  }),
  beforeLoad: ({ context, location }) => {
    requireAccount(context, location.href)
  },
  head: () => ({ meta: [{ title: 'Add a trip · Pin My Travels' }] }),
  component: NewTrip,
})

function NewTrip() {
  const { country } = Route.useSearch()
  return (
    <PageCard kicker="New trip" title="Where did you go?">
      <TripForm initialCountry={country} />
    </PageCard>
  )
}
