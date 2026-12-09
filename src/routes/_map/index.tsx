import { createFileRoute } from '@tanstack/react-router'

// The world map. The page itself lives in the layout (../_map.tsx), so the map
// stays put while moving between the world and a country.
export const Route = createFileRoute('/_map/')({})
