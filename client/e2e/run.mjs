// Visual + accessibility check with the installed Chrome. Needs MongoDB and the ML service (port 8001).
//   npm run build && npm run e2e
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, unlinkSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import AxeBuilder from '@axe-core/playwright'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..', '..')
const cfg = JSON.parse(readFileSync(path.join(here, 'test-account.json'), 'utf8'))
const shots = path.join(here, 'screenshots')
rmSync(shots, { recursive: true, force: true }); mkdirSync(shots, { recursive: true })
const BASE = `http://localhost:${cfg.port}`
const MONGO = `mongodb://127.0.0.1:27017/${cfg.database}`
const THEMES = ['field', 'harvest', 'monsoon', 'jamun', 'night']
const SIZES = [[1920, 1080], [1366, 768], [1280, 720], [768, 1024], [390, 844], [360, 800]]
const report = { screenshots: 0, overflow: [], hidden: [], console: [], contrast: [], theme: [], checks: [] }

const serverRequire = createRequire(path.join(root, 'server', 'package.json'))
const mongoose = serverRequire('mongoose')
await mongoose.connect(MONGO)
// remove upload files left by a previous (possibly interrupted) e2e run before dropping its database
for (const s of await mongoose.connection.collection('scans').find().toArray()) for (const f of [s.imageFile, s.annotatedFile]) try { unlinkSync(path.join(root, 'server', 'uploads', f)) } catch { /* already gone */ }
await mongoose.connection.dropDatabase(); await mongoose.disconnect()

const server = spawn(process.execPath, ['index.js'], { cwd: path.join(root, 'server'), stdio: 'ignore',
  env: { ...process.env, PORT: String(cfg.port), MONGO_URI: MONGO, ADMIN_EMAIL: cfg.admin.email, ADMIN_PASSWORD: cfg.admin.password } })
const created = []
let browser
try {
  for (let i = 0; ; i++) { try { await fetch(BASE + '/api/advisory'); break } catch { if (i > 60) throw new Error('server did not start'); await new Promise((r) => setTimeout(r, 500)) } }

  // ---- seed through the real API (real detection on real test photos, no invented data)
  const call = async (p, { token, body, form } = {}) => {
    const r = await fetch(BASE + '/api' + p, { method: body || form ? 'POST' : 'GET', headers: { ...(token && { Authorization: 'Bearer ' + token }), ...(body && { 'Content-Type': 'application/json' }) }, body: form ?? (body && JSON.stringify(body)) })
    if (!r.ok) throw new Error(p + ' ' + r.status + ' ' + (await r.text()))
    return r.json()
  }
  const { token } = await call('/auth/register', { body: cfg.farmer })
  const admin = (await call('/auth/login', { body: cfg.admin })).token
  const sow = new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10)
  const field = await call('/fields', { token, body: { name: 'North plot', farmerName: cfg.farmer.name, sowingDate: sow, location: { state: 'Maharashtra', district: 'Pune', lat: 18.52, lon: 73.85 } } })
  const imgDir = path.join(root, 'tests', 'images')
  const samples = ['faw', 'negative_non_maize'].flatMap((d) => existsSync(path.join(imgDir, d)) ? readdirSync(path.join(imgDir, d)).slice(0, 2).map((f) => path.join(imgDir, d, f)) : [])
  if (!samples.length) throw new Error('no sample images: run python scripts/fetch_commons_samples.py')
  for (const f of samples) {
    const form = new FormData(); form.append('image', new Blob([readFileSync(f)], { type: 'image/jpeg' }), 'sample.jpg'); form.append('fieldId', field._id)
    created.push(await call('/scans', { token, form }))
  }
  const scanId = created[0]._id

  const PAGES = {
    landing: [null, '/'], login: [null, '/login'], register: [null, '/register'],
    dashboard: [token, '/app'], weather: [token, '/app/weather'], history: [token, '/app/history'], result: [token, '/app/scans/' + scanId],
    fields: [token, '/app/fields'], fieldform: [token, '/app/fields/' + field._id], scan: [token, '/app/scan'], alerts: [token, '/app/alerts'], guide: [token, '/app/guide'], profile: [token, '/app/profile'],
    admin: [admin, '/admin'],
  }
  const SHOT_PAGES = ['landing', 'login', 'dashboard', 'weather', 'history', 'result']

  browser = await chromium.launch({ channel: 'chrome', headless: true })
  const context = async (theme, [w, h], tok) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'no-preference' })
    await ctx.addInitScript(([th, tk]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('theme', th); localStorage.setItem('lang', 'en'); if (tk) localStorage.setItem('token', tk); sessionStorage.setItem('seeded', '1') } }, [theme, tok])
    return ctx
  }
  const watch = (page, label) => {
    page.on('console', (m) => { if (m.type() === 'error') report.console.push(`${label}: ${m.text()}`) })
    page.on('pageerror', (e) => report.console.push(`${label}: ${e.message}`))
  }
  const settle = async (page) => {
    await page.waitForLoadState('networkidle')
    await page.waitForFunction(() => !document.body.innerText.includes('Loading...'), null, { timeout: 20000 })
    // scroll through so reveal animations fire, then return to the top
    await page.evaluate(async () => { const go = (top) => scrollTo({ top, behavior: 'instant' }); const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 90))); for (let y = 0; y <= document.body.scrollHeight; y += innerHeight / 2) { go(y); await frame() } go(document.body.scrollHeight); await frame(); go(0) })
    await page.waitForTimeout(900)
  }
  const layout = (page) => page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const clipped = [...document.querySelectorAll('main *, header *')].filter((el) => {
      if (el.closest('.table-responsive, .blob, .hero > .blob, .auth-brand > .blob, svg, canvas')) return false
      const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > vw + 1 || r.left < -1)
    }).slice(0, 4).map((el) => el.tagName + '.' + el.className)
    return { scroll: document.documentElement.scrollWidth - vw, clipped,
      hidden: [...document.querySelectorAll('.reveal')].filter((e) => !e.classList.contains('in')).length,
      theme: document.documentElement.getAttribute('data-theme') }
  })

  // one worker per theme, run in parallel
  await Promise.all(THEMES.map(async (theme) => { for (const size of SIZES) {
    for (const [name, [tok, url]] of Object.entries(PAGES)) {
      const shoot = SHOT_PAGES.includes(name)
      const audit = size[0] === 1366 || size[0] === 390
      if (!shoot && !audit && size[0] !== 360) continue
      const label = `${name} ${theme} ${size.join('x')}`
      const ctx = await context(theme, size, tok); const page = await ctx.newPage(); watch(page, label)
      await page.goto(BASE + url); await settle(page)
      const l = await layout(page)
      if (new URL(page.url()).pathname !== url) report.theme.push(`${label}: redirected to ${new URL(page.url()).pathname}`)
      if (l.scroll > 0 || l.clipped.length) report.overflow.push(`${label}: +${l.scroll}px ${l.clipped.join(' ')}`)
      if (l.hidden) report.hidden.push(`${label}: ${l.hidden} hidden`)
      if (l.theme !== theme) report.theme.push(`${label}: got ${l.theme}`)
      if (shoot) {
        // grow the viewport to the page height first, then let canvas charts finish redrawing
        const full = await page.evaluate(() => document.documentElement.scrollHeight)
        if (name === 'weather') { await page.setViewportSize({ width: size[0], height: Math.max(size[1], full) }); await page.waitForTimeout(1600) }
        await page.screenshot({ path: path.join(shots, `${name}__${theme}__${size[0]}x${size[1]}.png`), fullPage: true }); report.screenshots++
        if (name === 'weather') await page.setViewportSize({ width: size[0], height: size[1] }) }
      if (audit) {
        const res = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze()
        for (const v of res.violations) for (const n of v.nodes.slice(0, 4)) report.contrast.push(`${label}: ${n.target.join(' ')} -> ${n.any[0]?.message?.split('. Expected')[0]}`)
      }
      await ctx.close()
    }
    console.log('done', theme, size.join('x'))
  } }))

  // ---- behaviour checks
  const check = (name, ok) => report.checks.push(`${ok ? 'PASS' : 'FAIL'} ${name}`)
  {
    const ctx = await context('field', [1366, 768], token); const page = await ctx.newPage(); watch(page, 'behaviour')
    await page.goto(BASE + '/app'); await settle(page)
    await page.getByRole('button', { name: 'Choose colour theme' }).click()
    await page.screenshot({ path: path.join(shots, 'switcher__open.png') })
    await page.getByRole('menuitemradio', { name: /Night Scout/ }).click()
    await page.reload(); await settle(page)
    check('theme chosen in UI persists after reload', (await layout(page)).theme === 'night')
    await page.getByRole('button', { name: 'Choose colour theme' }).click(); await page.keyboard.press('Escape')
    check('Escape closes theme menu', (await page.getByRole('menu').count()) === 0)
    await page.goto(BASE + '/app/scans/' + scanId); await settle(page)
    await page.waitForFunction(() => document.querySelectorAll('main img').length === 2, null, { timeout: 15000 }).catch(() => {})
    const imgs = await page.$$eval('main img', (a) => a.map((i) => i.complete && i.naturalWidth > 0))
    check(`result page images load (${imgs.filter(Boolean).length}/${imgs.length})`, imgs.length === 2 && imgs.every(Boolean))
    await page.goto(BASE + '/app/weather'); await settle(page)
    await page.waitForSelector('.chart-box canvas', { timeout: 15000 }).catch(() => {})
    check('weather chart canvas rendered', (await page.locator('.chart-box canvas').count()) === 1)
    await ctx.close()
  }
  {
    const ctx = await context('night', [1366, 768], null); const page = await ctx.newPage(); watch(page, 'no-flash')
    await page.route('**/assets/*.js', (r) => r.abort()) // app bundle blocked: only the inline script can set the theme
    await page.goto(BASE + '/'); check('inline script applies stored theme before the app bundle (CSP allows it)', (await page.getAttribute('html', 'data-theme')) === 'night')
    report.console = report.console.filter((m) => !(m.startsWith('no-flash') && m.includes('ERR_FAILED')))
    await ctx.close()
  }
  {
    const ctx = await context('field', [1366, 768], null); const page = await ctx.newPage(); watch(page, 'anchor')
    await page.goto(BASE + '/'); await page.waitForLoadState('networkidle')
    await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })); await page.waitForTimeout(900)
    check('jumping to the page bottom leaves nothing hidden', (await layout(page)).hidden === 0)
    await page.reload(); await page.waitForLoadState('networkidle')
    await page.getByRole('link', { name: 'See how it works' }).click(); await page.waitForTimeout(1500)
    check('anchor link shows the steps section', (await page.locator('#how .reveal:not(.in)').count()) === 0)
    await ctx.close()
  }
  {
    const ctx = await context('jamun', [390, 844], token); const page = await ctx.newPage(); watch(page, 'mobile')
    await page.goto(BASE + '/app'); await settle(page)
    await page.getByRole('button', { name: 'Menu' }).click(); await page.waitForTimeout(400)
    await page.screenshot({ path: path.join(shots, 'drawer__jamun__390x844.png') })
    await page.getByRole('link', { name: 'History' }).click(); await page.waitForTimeout(500)
    check('mobile drawer navigates and closes', page.url().endsWith('/app/history') && (await page.locator('.sidebar.open').count()) === 0)
    await page.getByRole('button', { name: 'Choose colour theme' }).click(); await page.waitForTimeout(300)
    const box = await page.getByRole('menu').boundingBox()
    check('theme menu fits on a phone', box.x >= 0 && box.x + box.width <= 390)
    await ctx.close()
  }
} finally {
  await browser?.close()
  server.kill()
  for (const s of created) for (const f of [s.imageFile, s.annotatedFile]) try { unlinkSync(path.join(root, 'server', 'uploads', f)) } catch { /* already gone */ }
  writeFileSync(path.join(shots, 'report.json'), JSON.stringify(report, null, 2))
  console.log(`screenshots ${report.screenshots}`)
  for (const k of ['checks', 'overflow', 'hidden', 'theme', 'console', 'contrast']) console.log(`--- ${k}: ${report[k].length}\n` + [...new Set(report[k])].slice(0, 25).join('\n'))
}
