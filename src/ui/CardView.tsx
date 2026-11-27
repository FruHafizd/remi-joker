import { CSSProperties } from 'react'
import { Card, SUIT_SYMBOL, isJoker, rankLabel } from '../engine/cards'

/* Semua kartu digambar sebagai SVG dengan sistem koordinat 70 x 100. */

type Pt = [number, number]
const L = 21
const C = 35
const R = 49
const PIPS: Record<number, Pt[]> = {
  2: [[C, 25], [C, 75]],
  3: [[C, 25], [C, 50], [C, 75]],
  4: [[L, 25], [R, 25], [L, 75], [R, 75]],
  5: [[L, 25], [R, 25], [C, 50], [L, 75], [R, 75]],
  6: [[L, 25], [R, 25], [L, 50], [R, 50], [L, 75], [R, 75]],
  7: [[L, 25], [R, 25], [C, 37.5], [L, 50], [R, 50], [L, 75], [R, 75]],
  8: [[L, 25], [R, 25], [C, 37.5], [L, 50], [R, 50], [C, 62.5], [L, 75], [R, 75]],
  9: [[L, 23], [R, 23], [L, 41.5], [R, 41.5], [C, 50], [L, 58.5], [R, 58.5], [L, 77], [R, 77]],
  10: [[L, 23], [R, 23], [C, 32], [L, 41.5], [R, 41.5], [L, 58.5], [R, 58.5], [C, 68], [L, 77], [R, 77]],
}

const SERIF = "Georgia, 'Times New Roman', serif"

function FaceArt({ card }: { card: Card }) {
  const suit = card.suit!
  const sym = SUIT_SYMBOL[suit]
  const color = suit === 'H' || suit === 'D' ? '#c8102e' : '#17171f'
  const r = card.rank
  const label = rankLabel(r)

  const corner = (
    <>
      <text x="8.5" y="14" fontSize={label.length > 1 ? 11 : 14} fontWeight="800" textAnchor="middle" fontFamily={SERIF}>
        {label}
      </text>
      <text x="8.5" y="26" fontSize="12" textAnchor="middle">
        {sym}
      </text>
    </>
  )

  let center
  if (r === 1) {
    center = (
      <text x="35" y="62" fontSize="40" textAnchor="middle">
        {sym}
      </text>
    )
  } else if (r <= 10) {
    center = PIPS[r].map(([x, y], i) => (
      <text key={i} x={x} y={y + 5.5} fontSize="17" textAnchor="middle" transform={y > 50 ? `rotate(180 ${x} ${y})` : undefined}>
        {sym}
      </text>
    ))
  } else {
    // J / Q / K: bingkai emas dengan mahkota dan huruf besar
    const crown =
      r === 13
        ? 'M25 47 L27 37 L31.5 42 L35 34 L38.5 42 L43 37 L45 47 Z'
        : r === 12
          ? 'M25 47 Q26 36 31 41 Q35 31 39 41 Q44 36 45 47 Z'
          : 'M26 47 Q35 30 44 47 Z'
    center = (
      <>
        <rect x="17" y="20" width="36" height="60" rx="4" fill="#fff4cf" stroke={color} strokeWidth="1.2" />
        <rect x="19.5" y="22.5" width="31" height="55" rx="2.5" fill="none" stroke="#d4a017" strokeWidth="0.8" />
        <path d={crown} fill="#e8b400" stroke="#8a6500" strokeWidth="0.8" strokeLinejoin="round" />
        {r === 11 && <path d="M43 40 Q50 32 48 26" fill="none" stroke="#c8102e" strokeWidth="1.6" strokeLinecap="round" />}
        <text x="35" y="66" fontSize="26" fontWeight="900" textAnchor="middle" fontFamily={SERIF}>
          {label}
        </text>
        <text x="35" y="31" fontSize="9" textAnchor="middle">
          {sym}
        </text>
        <text x="35" y="75" fontSize="9" textAnchor="middle" transform="rotate(180 35 72)">
          {sym}
        </text>
      </>
    )
  }

  return (
    <svg className="art" viewBox="0 0 70 100" aria-hidden="true">
      <g fill={color} style={{ fontFamily: "'Segoe UI Symbol', 'Noto Sans Symbols2', 'Apple Symbols', sans-serif" }}>
        {corner}
        <g transform="rotate(180 35 50)">{corner}</g>
        {center}
      </g>
    </svg>
  )
}

/** Joker: badut istana dengan topi dua tanduk berlonceng. */
function JokerArt() {
  return (
    <svg className="art" viewBox="0 0 70 100" aria-hidden="true">
      <defs>
        <linearGradient id="jk-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3e8ff" />
          <stop offset="1" stopColor="#ffe3f1" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="66" height="96" rx="6" fill="url(#jk-bg)" />
      <rect x="4.5" y="4.5" width="61" height="91" rx="4" fill="none" stroke="#7c3aed" strokeWidth="1" strokeDasharray="2.5 2" />
      {/* tulisan vertikal di sudut supaya tetap terbaca saat kartu bertumpuk */}
      <text transform="translate(10.5 10) rotate(90)" fontSize="7.5" fontWeight="900" fill="#7c3aed" letterSpacing="0.6">
        JOKER
      </text>
      <text transform="translate(59.5 90) rotate(-90)" fontSize="7.5" fontWeight="900" fill="#7c3aed" letterSpacing="0.6">
        JOKER
      </text>
      {/* topi */}
      <path d="M35 46 C20 46 9 36 11 17 C19 26 27 30 36 35 Z" fill="#e63946" stroke="#7a1520" strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M35 46 C50 46 61 36 59 17 C51 26 43 30 34 35 Z" fill="#2a9d8f" stroke="#14524a" strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M26 45 Q35 24 44 45 Z" fill="#f4c430" stroke="#8a6500" strokeWidth="0.8" strokeLinejoin="round" />
      <circle cx="11" cy="16" r="3.2" fill="#ffd54a" stroke="#8a6500" strokeWidth="0.7" />
      <circle cx="59" cy="16" r="3.2" fill="#ffd54a" stroke="#8a6500" strokeWidth="0.7" />
      <circle cx="35" cy="27" r="3" fill="#ffd54a" stroke="#8a6500" strokeWidth="0.7" />
      <rect x="21" y="43.5" width="28" height="4.2" rx="2" fill="#7c3aed" />
      {/* wajah */}
      <circle cx="35" cy="58" r="13.5" fill="#ffe1bf" stroke="#a9744a" strokeWidth="0.9" />
      <circle cx="29.7" cy="55.5" r="1.7" fill="#2b1b12" />
      <circle cx="40.3" cy="55.5" r="1.7" fill="#2b1b12" />
      <circle cx="27" cy="61" r="2.4" fill="#ff9db4" opacity="0.8" />
      <circle cx="43" cy="61" r="2.4" fill="#ff9db4" opacity="0.8" />
      <circle cx="35" cy="59" r="2.2" fill="#e63946" />
      <path d="M28.5 63.5 Q35 70 41.5 63.5" fill="none" stroke="#7a1520" strokeWidth="1.3" strokeLinecap="round" />
      {/* kerah bergerigi */}
      <path d="M17 73 L22 82 L27 73.5 L32 82.5 L35 74 L38 82.5 L43 73.5 L48 82 L53 73 Q35 79 17 73 Z" fill="#f4c430" stroke="#8a6500" strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M22 82 L27 73.5 L32 82.5 L38 82.5 L43 73.5 L48 82" fill="none" stroke="#e63946" strokeWidth="0.6" />
      {/* bintang hias */}
      <text x="17" y="46" fontSize="7" fill="#7c3aed" textAnchor="middle">
        ✦
      </text>
      <text x="54" y="48" fontSize="6" fill="#e63946" textAnchor="middle">
        ✦
      </text>
      <text x="35" y="93" fontSize="6.5" fontWeight="800" fill="#7c3aed" textAnchor="middle" letterSpacing="1">
        ★ WILD ★
      </text>
    </svg>
  )
}

/** Punggung kartu: pola belah ketupat merah dengan lambang di tengah, dipasang sebagai variabel CSS --back. */
const BACK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 70 100">
<defs><pattern id="p" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
<rect width="9" height="9" fill="#a3182f"/><path d="M0 4.5H9M4.5 0V9" stroke="#cf3a54" stroke-width="0.9"/><circle cx="4.5" cy="4.5" r="1.3" fill="#ffd166"/></pattern></defs>
<rect width="70" height="100" fill="#fffdf6"/>
<rect x="4" y="4" width="62" height="92" rx="4" fill="url(#p)"/>
<rect x="4" y="4" width="62" height="92" rx="4" fill="none" stroke="#ffd166" stroke-width="1.2"/>
<circle cx="35" cy="50" r="12.5" fill="#7d1226" stroke="#ffd166" stroke-width="1.6"/>
<text x="35" y="57" font-size="19" text-anchor="middle" fill="#ffd166" font-family="Segoe UI Symbol, sans-serif">♠</text></svg>`

export const BACK_URI = `url("data:image/svg+xml,${encodeURIComponent(BACK_SVG)}")`

interface Props {
  card?: Card
  faceDown?: boolean
  small?: boolean
  highlight?: boolean
  selected?: boolean
  hint?: boolean
  shake?: boolean
  gold?: boolean
  style?: CSSProperties
  onClick?: () => void
  title?: string
}

export function CardView({ card, faceDown, small, highlight, selected, hint, shake, gold, style, onClick, title }: Props) {
  const cls = [
    'card',
    small ? 'small' : '',
    highlight ? 'highlight' : '',
    selected ? 'selected' : '',
    hint ? 'hint' : '',
    shake ? 'shake' : '',
    gold ? 'gold' : '',
    onClick ? 'clickable' : '',
  ]
  if (faceDown || !card) {
    return <div className={[...cls, 'back'].join(' ')} style={style} onClick={onClick} title={title} />
  }
  const joker = isJoker(card)
  return (
    <div className={[...cls, 'face', joker ? 'joker' : ''].join(' ')} style={style} onClick={onClick} title={title}>
      {joker ? <JokerArt /> : <FaceArt card={card} />}
    </div>
  )
}
