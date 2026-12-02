import { useEffect, useRef, useState } from 'react'
import { THEMES } from './themes'
import { useTheme } from './ThemeProvider'
import { useI18n } from '../i18n'

export default function ThemeSwitcher() {
  const { theme, setTheme } = useTheme(); const { t, lang } = useI18n(); const [open, setOpen] = useState(false)
  const root = useRef(null); const button = useRef(null); const items = useRef([])
  useEffect(() => {
    if (!open) return
    items.current[THEMES.findIndex((x) => x.id === theme)]?.focus()
    const outside = (e) => { if (!root.current.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open]) // eslint-disable-line
  const close = () => { setOpen(false); button.current.focus() }
  const onKey = (e) => {
    if (!open) return
    if (e.key === 'Escape') { e.preventDefault(); close(); return }
    if (e.key === 'Tab') { setOpen(false); return }
    const i = items.current.indexOf(document.activeElement)
    const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: THEMES.length - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    items.current[(next + THEMES.length) % THEMES.length].focus()
  }
  return (
    <div className="theme-switch" ref={root} onKeyDown={onKey}>
      <button ref={button} type="button" className="icon-btn" aria-haspopup="menu" aria-expanded={open} aria-label={t('chooseTheme')} title={t('chooseTheme')} onClick={() => setOpen((o) => !o)}>
        <i className="bi bi-palette" aria-hidden="true" />
      </button>
      {open && (
        <div className="theme-pop" role="menu" aria-label={t('chooseTheme')}>
          {THEMES.map((x, i) => (
            <button key={x.id} ref={(el) => (items.current[i] = el)} type="button" role="menuitemradio" aria-checked={theme === x.id} className="theme-item" onClick={() => { setTheme(x.id); close() }}>
              <span className="swatches" aria-hidden="true">{x.swatch.map((c) => <span key={c} style={{ background: c }} />)}</span>
              <span className="flex-grow-1 text-start">{x.name[lang]}</span>
              <i className={'bi bi-check-lg ' + (theme === x.id ? '' : 'invisible')} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
