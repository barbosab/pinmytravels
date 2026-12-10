/**
 * One passport stamp, drawn as SVG: a shape in a single ink, the country's
 * name and code, a word like ARRIVED, a small emblem and the date, with a
 * worn-ink texture. Everything about its look comes from stampDesign(seed).
 */
import { useId, type ReactNode } from 'react'
import { countryName } from '../lib/countries'
import { stampDesign, type StampEmblem } from '../lib/stamp-design'

const W = 140
const H = 120
const CX = W / 2
const CY = H / 2
const FONT = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace"

function Emblem({ kind, x, y, size, ink }: { kind: StampEmblem; x: number; y: number; size: number; ink: string }) {
  const s = size / 24
  const t = `translate(${x - size / 2} ${y - size / 2}) scale(${s})`
  const common = { fill: ink, transform: t }
  switch (kind) {
    case 'plane':
      return <path {...common} d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />
    case 'star':
      return <path {...common} d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" />
    case 'ship':
      return <path {...common} d="M3 15l1.5 5h15l1.5-5-9-3zM11 3h2v7l5 1.7V7h-3V5h-4zM6 11.7L11 10V5H8v2H6z" />
    case 'mountain':
      return <path {...common} d="M2 20L9 7l4 7 2-3 7 9z" />
    case 'sun':
      return (
        <g transform={t} fill={ink}>
          <circle cx="12" cy="12" r="5" />
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x="11" y="0.5" width="2" height="4" transform={`rotate(${i * 45} 12 12)`} />
          ))}
        </g>
      )
  }
}

/** Text squeezed to fit `width` when it's long. */
function Fit({ children, x, y, width, size, ink, weight = 700 }: {
  children: ReactNode
  x: number
  y: number
  width: number
  size: number
  ink: string
  weight?: number
}) {
  const text = String(children)
  const natural = text.length * size * 0.62
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      fontFamily={FONT}
      fontSize={size}
      fontWeight={weight}
      fill={ink}
      letterSpacing={0.5}
      {...(natural > width ? { textLength: width, lengthAdjust: 'spacingAndGlyphs' } : {})}
    >
      {text}
    </text>
  )
}

export function Stamp({ countryCode, dateLabel, seed }: { countryCode: string; dateLabel: string; seed: number }) {
  const id = useId().replace(/:/g, '')
  const d = stampDesign(seed)
  const name = countryName(countryCode).toUpperCase()
  const ink = d.ink
  const stroke = { fill: 'none', stroke: ink }

  let outline: ReactNode
  let body: ReactNode
  if (d.shape === 'circle') {
    const r = 54
    outline = (
      <>
        <circle cx={CX} cy={CY} r={r} {...stroke} strokeWidth={3} />
        {d.doubleBorder && <circle cx={CX} cy={CY} r={r - 6} {...stroke} strokeWidth={1.2} />}
        <circle cx={CX} cy={CY} r={r - 20} {...stroke} strokeWidth={1} strokeDasharray="2 3" />
      </>
    )
    const arc = `M ${CX - (r - 13)} ${CY} A ${r - 13} ${r - 13} 0 0 1 ${CX + (r - 13)} ${CY}`
    body = (
      <>
        <path id={`${id}-arc`} d={arc} fill="none" />
        <text fontFamily={FONT} fontSize={name.length > 14 ? 8 : 10} fontWeight={700} fill={ink} letterSpacing={1}>
          <textPath href={`#${id}-arc`} startOffset="50%" textAnchor="middle">
            {name.length > 22 ? `${name.slice(0, 21)}…` : name}
          </textPath>
        </text>
        <Fit x={CX} y={CY + 5} width={50} size={21} ink={ink}>
          {countryCode}
        </Fit>
        <Fit x={CX} y={CY + 17} width={52} size={8} ink={ink} weight={600}>
          {dateLabel}
        </Fit>
        <Fit x={CX} y={CY + 36} width={60} size={8} ink={ink}>
          {d.word}
        </Fit>
        <Emblem kind={d.emblem} x={CX} y={CY - 24} size={10} ink={ink} />
      </>
    )
  } else if (d.shape === 'oval') {
    outline = (
      <>
        <ellipse cx={CX} cy={CY} rx={66} ry={52} {...stroke} strokeWidth={3} />
        {d.doubleBorder && <ellipse cx={CX} cy={CY} rx={60} ry={46} {...stroke} strokeWidth={1.2} />}
        <line x1={CX - 48} y1={CY - 12} x2={CX + 48} y2={CY - 12} stroke={ink} strokeWidth={1} />
        <line x1={CX - 48} y1={CY + 18} x2={CX + 48} y2={CY + 18} stroke={ink} strokeWidth={1} />
      </>
    )
    body = (
      <>
        <Fit x={CX} y={CY - 22} width={96} size={11} ink={ink}>
          {name}
        </Fit>
        <Emblem kind={d.emblem} x={CX - 30} y={CY + 3} size={16} ink={ink} />
        <Fit x={CX + 10} y={CY + 10} width={52} size={20} ink={ink}>
          {countryCode}
        </Fit>
        <Fit x={CX} y={CY + 30} width={84} size={9} ink={ink} weight={600}>
          {`${d.word} · ${dateLabel}`}
        </Fit>
      </>
    )
  } else {
    const points =
      d.shape === 'octagon'
        ? '30,8 110,8 134,32 134,88 110,112 30,112 6,88 6,32'
        : '8,10 132,10 132,110 8,110'
    const inner =
      d.shape === 'octagon'
        ? '33,14 107,14 128,35 128,85 107,106 33,106 12,85 12,35'
        : '14,16 126,16 126,104 14,104'
    outline = (
      <>
        <polygon points={points} {...stroke} strokeWidth={3} strokeLinejoin="round" />
        {d.doubleBorder && <polygon points={inner} {...stroke} strokeWidth={1.2} strokeLinejoin="round" />}
      </>
    )
    body = (
      <>
        <Fit x={CX} y={32} width={100} size={10} ink={ink}>
          {d.word}
        </Fit>
        <line x1={24} y1={38} x2={116} y2={38} stroke={ink} strokeWidth={1} />
        <Fit x={CX} y={56} width={104} size={12} ink={ink}>
          {name}
        </Fit>
        <Emblem kind={d.emblem} x={CX - 26} y={74} size={16} ink={ink} />
        <Fit x={CX + 12} y={81} width={50} size={20} ink={ink}>
          {countryCode}
        </Fit>
        <line x1={24} y1={88} x2={116} y2={88} stroke={ink} strokeWidth={1} />
        <Fit x={CX} y={100} width={96} size={9} ink={ink} weight={600}>
          {dateLabel}
        </Fit>
      </>
    )
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      // A guessed date's "~" would be read out as "tilde".
      aria-label={`${countryName(countryCode)}, ${dateLabel.replace(/^~/, 'about ')}`}
      className="h-full w-full overflow-visible"
    >
      <defs>
        {/* Worn ink: wobble the edges a little and knock out specks. */}
        <filter id={`${id}-ink`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={d.texture} result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale={1.6} result="wobbly" />
          <feColorMatrix
            in="noise"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -6 0 0 0 4.2"
            result="specks"
          />
          <feComposite in="wobbly" in2="specks" operator="in" />
        </filter>
      </defs>
      <g filter={`url(#${id}-ink)`} opacity={0.88}>
        {outline}
        {body}
      </g>
    </svg>
  )
}
