import { createFileRoute, notFound } from '@tanstack/react-router'
import { PageCard } from '../../components/PageCard'
import { TripForm } from '../../components/TripForm'
import { requireAccount } from '../../lib/guards'
import { getTravelFn } from '../../server/functions/travel'

export const Route = createFileRoute('/trips/$tripId')({
  beforeLoad: ({ context, location }) => {
    requireAccount(context, location.href)
  },
  loader: async ({ params }) => {
    const { trips } = await getTravelFn()
    const trip = trips.find((t) => t.id === params.tripId)
    if (!trip) throw notFound()
    return trip
  },
  head: () => ({ meta: [{ title: 'Edit trip · Pin My Travels' }] }),
  component: EditTrip,
})

function EditTrip() {
  const trip = Route.useLoaderData()
  return (
    <PageCard kicker="Your trip" title="Edit trip">
      <TripForm trip={trip} />
    </PageCard>
  )
}
