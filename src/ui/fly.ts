/** Kartu terbang dari satu elemen ke elemen lain (animasi saja, tidak mengubah state). */
export function flyBetween(fromSel: string, toSel: string): Promise<void> {
  const a = document.querySelector(fromSel)
  const b = document.querySelector(toSel)
  if (!a || !b) return Promise.resolve()
  const ra = a.getBoundingClientRect()
  const rb = b.getBoundingClientRect()
  const el = document.createElement('div')
  el.className = 'card back small flying'
  el.style.left = `${ra.left + ra.width / 2 - 18}px`
  el.style.top = `${ra.top + ra.height / 2 - 26}px`
  document.body.appendChild(el)
  const dx = rb.left + rb.width / 2 - (ra.left + ra.width / 2)
  const dy = rb.top + rb.height / 2 - (ra.top + ra.height / 2)
  const anim = el.animate(
    [
      { transform: 'translate(0,0) scale(1) rotate(0deg)' },
      { transform: `translate(${dx}px,${dy}px) scale(1.2) rotate(12deg)` },
    ],
    { duration: 480, easing: 'ease-in-out', fill: 'forwards' },
  )
  // tab yang sedang di latar belakang bisa menahan animasi; jangan sampai game ikut menggantung
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, 800))
  return Promise.race([anim.finished.then(() => undefined, () => undefined), timeout]).then(() => el.remove())
}

export const seatSel = (seat: number) => `[data-seat="${seat}"]`
