// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ThemeProvider, useTheme } from './ThemeProvider'
import ThemeSwitcher from './ThemeSwitcher'
import { I18nProvider } from '../i18n'
import { DEFAULT_THEME, THEMES } from './themes'

const store = new Map()
const memory = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }
const html = () => document.documentElement
const file = (p) => readFileSync(resolve(process.cwd(), p), 'utf8')

beforeEach(() => { store.clear(); Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: memory }); html().removeAttribute('data-theme') })
afterEach(cleanup)

const Probe = () => { const { theme, setTheme } = useTheme(); return <><output>{theme}</output><button onClick={() => setTheme('night')}>go</button><button onClick={() => setTheme('bogus')}>bad</button></> }
const mount = (ui) => render(<ThemeProvider><I18nProvider>{ui}</I18nProvider></ThemeProvider>)

describe('theme provider', () => {
  it('offers five themes with exactly one dark theme', () => {
    expect(THEMES).toHaveLength(5)
    expect(THEMES.filter((t) => t.dark)).toHaveLength(1)
  })
  it('applies the default theme to <html>', () => {
    mount(<Probe />)
    expect(html().getAttribute('data-theme')).toBe(DEFAULT_THEME)
    expect(html().getAttribute('data-bs-theme')).toBe('light')
  })
  it('applies synchronously and persists', () => {
    mount(<Probe />)
    act(() => { screen.getByText('go').click() })
    expect(html().getAttribute('data-theme')).toBe('night')
    expect(html().getAttribute('data-bs-theme')).toBe('dark')
    expect(store.get('theme')).toBe('night')
  })
  it('restores a stored theme', () => {
    store.set('theme', 'jamun'); mount(<Probe />)
    expect(screen.getByRole('status').textContent).toBe('jamun')
  })
  it('rejects an unknown stored value and an unknown setTheme call', () => {
    store.set('theme', '<script>'); mount(<Probe />)
    expect(html().getAttribute('data-theme')).toBe(DEFAULT_THEME)
    act(() => { screen.getByText('bad').click() })
    expect(html().getAttribute('data-theme')).toBe(DEFAULT_THEME)
  })
  it('still works when localStorage throws', () => {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked') } })
    mount(<Probe />)
    act(() => { screen.getByText('go').click() })
    expect(html().getAttribute('data-theme')).toBe('night')
  })
})

describe('theme switcher', () => {
  const open = () => { fireEvent.click(screen.getByRole('button', { name: 'Choose colour theme' })) }
  it('lists five themes and marks the active one', () => {
    mount(<ThemeSwitcher />); open()
    const items = screen.getAllByRole('menuitemradio')
    expect(items).toHaveLength(5)
    expect(items.filter((i) => i.getAttribute('aria-checked') === 'true')).toHaveLength(1)
  })
  it('selects a theme and closes', () => {
    mount(<ThemeSwitcher />); open()
    fireEvent.click(screen.getByText('Monsoon Sky'))
    expect(html().getAttribute('data-theme')).toBe('monsoon')
    expect(screen.queryByRole('menu')).toBeNull()
  })
  it('supports arrow keys and closes on Escape, returning focus', () => {
    mount(<ThemeSwitcher />); open()
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' })
    expect(document.activeElement.textContent).toContain('Harvest Clay')
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement.getAttribute('aria-label')).toBe('Choose colour theme')
  })
  it('closes on outside click', () => {
    mount(<ThemeSwitcher />); open()
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('menu')).toBeNull()
  })
})

describe('static theme files', () => {
  const css = file('src/theme/themes.css')
  const vars = (id) => {
    const block = css.split(/\n\n/).find((b) => b.includes(`[data-theme="${id}"]`))
    return Object.fromEntries([...block.matchAll(/--([\w-]+): ([\d,]+);/g)].map((m) => [m[1], m[2].split(',').map(Number)]))
  }
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
  const PAIRS = [['text', 'bg'], ['text', 'card'], ['text-soft', 'card'], ['text-muted', 'card'], ['text-muted', 'bg'], ['text-muted', 'tint-1'],
    ['heading', 'card'], ['heading', 'tint-1'], ['link', 'card'], ['link', 'bg'], ['on-primary', 'primary'], ['on-primary', 'primary-hover'], ['on-accent', 'accent-btn'],
    ['side-text', 'side-from'], ['side-text', 'side-to'], ['ok', 'ok-bg'], ['warn', 'warn-bg'], ['bad', 'bad-bg'], ['bad', 'card']]

  it.each(THEMES.map((t) => t.id))('%s defines full scales and passes WCAG AA text contrast', (id) => {
    const v = vars(id)
    for (const s of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]) { expect(v['brand-' + s]).toBeDefined(); expect(v['accent-' + s]).toBeDefined() }
    const failures = PAIRS.filter(([f, b]) => ratio(v[f], v[b]) < 4.5).map(([f, b]) => `${f} on ${b}: ${ratio(v[f], v[b]).toFixed(2)}`)
    expect(failures).toEqual([])
  })

  it('inline script in index.html knows every theme and rejects unknown values', () => {
    const script = file('index.html').match(/<script>([\s\S]*?)<\/script>/)[1]
    for (const t of THEMES) expect(script).toContain(`'${t.id}'`)
    for (const [stored, expected] of [['night', 'night'], ['nope', DEFAULT_THEME]]) {
      store.set('theme', stored); new Function(script)()
      expect(html().getAttribute('data-theme')).toBe(expected)
    }
  })
})
