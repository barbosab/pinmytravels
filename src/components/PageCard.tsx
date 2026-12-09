import type { ReactNode } from 'react'

export function PageCard({ kicker, title, children }: { kicker: string; title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl border-t-2 border-ink pt-5">
      <p className="stamp-title text-sm text-stamp">{kicker}</p>
      <h1 className="atlas-title mt-2 mb-7">{title}</h1>
      {children}
    </div>
  )
}
