/**
 * The passport book: a cover, a page about its holder, then pages of stamps.
 * Clearly a keepsake: it says on the cover and inside that it is not a travel
 * document, and it carries no name, photo or number.
 */
import type { ReactNode } from 'react'
import type { PassportView } from '../lib/passport'
import { stampDesign } from '../lib/stamp-design'
import { Stamp } from './Stamp'

const STAMPS_PER_PAGE = 6

function Page({ children, number, className = '' }: { children: ReactNode; number?: number; className?: string }) {
  return (
    <section
      className={`passport-page relative aspect-[88/125] w-full overflow-hidden rounded-xl shadow-md ${className}`}
    >
      {children}
      {number !== undefined && (
        <span className="absolute bottom-2 left-0 right-0 text-center font-[var(--font-stamp)] text-[10px] text-ink-soft">
          {number}
        </span>
      )}
    </section>
  )
}

function Globe() {
  return (
    <svg viewBox="0 0 100 100" className="mx-auto h-24 w-24" aria-hidden>
      <g fill="none" stroke="#d9b45a" strokeWidth="2.2">
        <circle cx="50" cy="50" r="38" />
        <ellipse cx="50" cy="50" rx="16" ry="38" />
        <line x1="12" y1="50" x2="88" y2="50" />
        <path d="M18 31 Q50 39 82 31 M18 69 Q50 61 82 69" />
      </g>
      <path d="M50 4 l3 6 h-6z M50 96 l3 -6 h-6z" fill="#d9b45a" />
    </svg>
  )
}

function Cover({ handle }: { handle: string }) {
  return (
    <Page className="flex flex-col items-center justify-between bg-[#1f2a44] px-6 py-10 text-center text-[#d9b45a]">
      <p className="stamp-title text-xs tracking-[0.3em]">Pin My Travels</p>
      <div className="space-y-4">
        <p className="stamp-title text-2xl tracking-[0.25em]">Passport</p>
        <Globe />
        <p className="stamp-title text-sm tracking-[0.2em]">of travels</p>
      </div>
      <div className="space-y-1">
        <p className="text-base font-semibold">@{handle}</p>
        <p className="text-[10px] tracking-wide opacity-80">A keepsake, not a travel document</p>
      </div>
    </Page>
  )
}

function Holder({ passport }: { passport: PassportView }) {
  const rows: [string, string][] = [
    ['Holder', `@${passport.handle}`],
    ['Countries', String(passport.countryCount)],
    ['Stamps', String(passport.stamps.length)],
    ['Travelling since', passport.sinceYear ? String(passport.sinceYear) : 'Not yet'],
  ]
  return (
    <Page number={1} className="passport-paper px-6 py-8">
      <p className="stamp-title text-xs text-stamp">This passport belongs to</p>
      <dl className="mt-6 space-y-4">
        {rows.map(([label, value]) => (
          <div key={label} className="border-b border-dashed border-ink/20 pb-2">
            <dt className="stamp-title text-[10px] text-ink-soft">{label}</dt>
            <dd className="text-lg font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-8 text-[11px] leading-snug text-ink-soft">
        Issued by Pin My Travels for fun. It holds no name, photo or document number, and no border will
        accept it.
      </p>
    </Page>
  )
}

function StampPage({ stamps, number }: { stamps: PassportView['stamps']; number: number }) {
  return (
    <Page number={number} className="passport-paper p-3 pb-7">
      <div className="grid h-full grid-cols-2 grid-rows-3 gap-1">
        {stamps.map((s) => {
          const d = stampDesign(s.seed)
          return (
            <div key={s.key} className="relative flex items-center justify-center">
              <div
                className="h-[88%] w-[96%]"
                style={{ transform: `translate(${d.dx * 100}%, ${d.dy * 100}%) rotate(${d.rotate}deg)` }}
              >
                <Stamp countryCode={s.countryCode} dateLabel={s.dateLabel} seed={s.seed} />
              </div>
            </div>
          )
        })}
      </div>
    </Page>
  )
}

export function Passport({ passport }: { passport: PassportView }) {
  const pages: PassportView['stamps'][] = []
  for (let i = 0; i < passport.stamps.length; i += STAMPS_PER_PAGE) {
    pages.push(passport.stamps.slice(i, i + STAMPS_PER_PAGE))
  }
  if (pages.length === 0) pages.push([])
  return (
    <div className="passport-book mx-auto grid max-w-4xl gap-6 sm:grid-cols-2">
      <Cover handle={passport.handle} />
      <Holder passport={passport} />
      {pages.map((stamps, i) => (
        <StampPage key={i} stamps={stamps} number={i + 2} />
      ))}
    </div>
  )
}
