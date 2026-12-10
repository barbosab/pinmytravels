import { createFileRoute } from '@tanstack/react-router'

export interface MapSearch {
  /** 'approximate': list only the trips whose dates are a guess, to confirm them. */
  dates?: 'approximate'
}

// The world map. The page itself lives in the layout (../_map.tsx), so the map
// stays put while moving between the world and a country.
export const Route = createFileRoute('/_map/')({
  validateSearch: (search: Record<string, unknown>): MapSearch =>
    search.dates === 'approximate' ? { dates: 'approximate' } : {},
})
