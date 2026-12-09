import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  beforeLoad: ({ context }) => {
    // Signed in with the provider but no account yet: finish signing up.
    if (context.authenticated && !context.user) throw redirect({ to: '/signup' })
  },
  component: Home,
})

function Home() {
  const { user } = Route.useRouteContext()
  if (!user) return <Landing />
  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold">Welcome, @{user.handle}</h1>
      <div className="rounded-2xl border-2 border-dashed border-ink/20 bg-white/60 p-8">
        <p className="stamp-title text-sm text-stamp">Coming next</p>
        <p className="mt-2 text-ink-soft">
          Your map of visited and wished-for countries, and your passport of stamps, are on their way.
        </p>
      </div>
    </section>
  )
}

function Landing() {
  return (
    <section className="grid items-center gap-10 py-6 md:grid-cols-2">
      <div className="space-y-5">
        <p className="stamp-title text-sm text-stamp">Your travels, pinned</p>
        <h1 className="text-4xl font-bold leading-tight md:text-5xl">
          Pin where you've been. Dream up where you're going.
        </h1>
        <p className="text-lg text-ink-soft">
          Keep a map of your trips and your wish list, with private notes, and collect a stamp for every
          country you visit.
        </p>
        <a
          href="/auth/login"
          className="inline-block rounded-full bg-sea px-6 py-3 text-lg font-semibold text-white hover:bg-sea-deep"
        >
          Sign in to start
        </a>
        <p className="text-sm text-ink-soft">
          Just places and dates. No real names, document numbers or photos, ever.
        </p>
      </div>
      <div aria-hidden className="grid grid-cols-3 gap-4">
        {['🗼', '🏯', '🗽', '🏝️', '🏔️', '🕌'].map((icon, i) => (
          <div
            key={icon}
            className="flex aspect-square items-center justify-center rounded-xl border-4 border-double border-stamp/60 bg-white/70 text-4xl"
            style={{ transform: `rotate(${[-6, 4, -2, 7, -5, 3][i]}deg)` }}
          >
            {icon}
          </div>
        ))}
      </div>
    </section>
  )
}
