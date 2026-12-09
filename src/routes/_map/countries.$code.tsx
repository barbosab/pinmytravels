import { createFileRoute, notFound, redirect, rootRouteId } from '@tanstack/react-router'
import { countryName, isCountryCode } from '../../lib/countries'
import { requireAccount } from '../../lib/guards'

// One country, zoomed in: /countries/jp. The page itself lives in the layout
// (../_map.tsx), so the map flies there instead of loading again.
export const Route = createFileRoute('/_map/countries/$code')({
  params: {
    parse: ({ code }) => ({ code: code.toUpperCase() }),
    stringify: ({ code }) => ({ code: code.toLowerCase() }),
  },
  beforeLoad: ({ context, location, params }) => {
    requireAccount(context, location.href)
    // The layout doesn't render an outlet, so let the root show the not-found page.
    if (!isCountryCode(params.code)) throw notFound({ routeId: rootRouteId })
    // One address per country: /countries/JP becomes /countries/jp.
    if (location.pathname !== `/countries/${params.code.toLowerCase()}`) {
      throw redirect({ to: '/countries/$code', params, replace: true })
    }
  },
  head: ({ params }) => ({ meta: [{ title: `${countryName(params.code)} · Pin My Travels` }] }),
})
