import type { ReactNode } from 'react'

export function PageCard({ kicker, title, children }: { kicker: string; title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border-2 border-dashed border-ink/20 bg-white/70 p-6 sm:p-8">
      <p className="stamp-title text-sm text-stamp">{kicker}</p>
      <h1 className="mt-1 mb-6 text-2xl font-bold">{title}</h1>
      {children}
    </div>
  )
}
