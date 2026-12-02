import { useEffect, useRef } from 'react'

// Scroll reveal: IntersectionObserver plus a scroll/resize/hashchange sweep, so fast scrolling or anchor jumps
// (which can skip past an element between observer callbacks) never leave content hidden.
export function useReveal() {
  const ref = useRef(null)
  useEffect(() => {
    const pending = new Set(ref.current.querySelectorAll('.reveal'))
    const show = (el) => { el.classList.add('in'); pending.delete(el) }
    const sweep = () => pending.forEach((el) => { if (el.getBoundingClientRect().top < window.innerHeight * 0.95) show(el) })
    const io = 'IntersectionObserver' in window
      ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target) } }), { threshold: 0.1 })
      : null
    if (io) pending.forEach((el) => io.observe(el))
    const events = ['scroll', 'resize', 'hashchange']
    events.forEach((n) => window.addEventListener(n, sweep, { passive: true }))
    sweep()
    return () => { io?.disconnect(); events.forEach((n) => window.removeEventListener(n, sweep)) }
  }, [])
  return ref
}
