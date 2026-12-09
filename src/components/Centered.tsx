import type { ReactNode } from 'react'

export function Centered({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border-2 border-dashed border-ink/20 bg-white/60 p-8 text-center">
      <h1 className="stamp-title mb-3 text-xl text-stamp">{title}</h1>
      {children}
    </div>
  )
}

export function NotFound() {
  return (
    <Centered title="Off the map">
      <p>That page doesn't exist, or it isn't yours.</p>
      <a href="/" className="mt-4 inline-block text-sea underline">
        Go home
      </a>
    </Centered>
  )
}
