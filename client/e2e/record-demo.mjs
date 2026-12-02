// Records a captioned walkthrough of the real app in Chrome. Needs MongoDB, the ML service (8001) and a build.
//   node e2e/record-demo.mjs   ->  documentation/demo/FAW_Project_Demo.mp4
import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..', '..')
const cfg = JSON.parse(readFileSync(path.join(here, 'demo-account.json'), 'utf8'))
const out = path.join(root, 'documentation', 'demo')
// narrated mode: node e2e/record-demo.mjs --narrate  (scene lengths follow voice/segments.json made by voice/align.py)
const NARRATE = process.argv.includes('--narrate')
const segs = NARRATE ? JSON.parse(readFileSync(path.join(out, 'voice', 'segments.json'), 'utf8')) : []
const marks = []
const tmp = path.join(out, 'tmp')
mkdirSync(path.join(out, 'steps'), { recursive: true }); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true })
const BASE = `http://localhost:${cfg.port}`
const MONGO = `mongodb://127.0.0.1:27017/${cfg.database}`
const img = (d, f) => path.join(root, 'tests', 'images', d, f)
const FAW = img('faw', 'Lagarta_do_Cartucho_03.jpg')
const CORN = img('maize_healthy', 'maize_leaf_crop_from_Cartucho_04.jpg')

const mongoose = createRequire(path.join(root, 'server', 'package.json'))('mongoose')
const uploadsCleanup = async () => {
  await mongoose.connect(MONGO)
  for (const s of await mongoose.connection.collection('scans').find().toArray()) for (const f of [s.imageFile, s.annotatedFile]) try { unlinkSync(path.join(root, 'server', 'uploads', f)) } catch { /* gone */ }
  await mongoose.connection.dropDatabase(); await mongoose.disconnect()
}
await uploadsCleanup()
const server = spawn(process.execPath, ['index.js'], { cwd: path.join(root, 'server'), stdio: 'ignore',
  env: { ...process.env, PORT: String(cfg.port), MONGO_URI: MONGO, ADMIN_EMAIL: cfg.admin.email, ADMIN_PASSWORD: cfg.admin.password } })

let browser, video
const chapters = []
try {
  for (let i = 0; ; i++) { try { await fetch(BASE + '/api/advisory'); break } catch { if (i > 60) throw new Error('server did not start'); await new Promise((r) => setTimeout(r, 500)) } }
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  const size = { width: 1280, height: 720 }
  const context = await browser.newContext({ viewport: size, recordVideo: { dir: tmp, size }, acceptDownloads: true })
  const page = await context.newPage()
  video = page.video()
  const t0 = Date.now()
  const wait = (s) => page.waitForTimeout(s * 1000)
  const now = () => (Date.now() - t0) / 1000
  const length = (n) => segs[n - 1].end - segs[n - 1].start
  const scene = async (n) => {
    if (!NARRATE) return
    if (n > 1) { const left = marks[n - 1] + length(n - 1) + 0.35 - now(); if (left > 0) await wait(left) }
    marks[n] = now()
  }
  const ready = async () => { await page.waitForLoadState('networkidle'); await page.waitForFunction(() => !document.body.innerText.includes('Loading...'), null, { timeout: 30000 }) }

  // caption bar + visible pointer, re-created whenever a full page load removed them
  const overlay = () => page.evaluate(() => {
    if (document.getElementById('demo-cap')) return
    const cap = document.createElement('div'); cap.id = 'demo-cap'
    cap.style.cssText = 'position:fixed;left:270px;right:20px;bottom:14px;z-index:99999;pointer-events:none;background:rgba(10,20,14,.93);color:#fff;border-radius:12px;padding:12px 18px;font:16px/1.4 "Segoe UI",sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35);border-left:5px solid #fcd34d'
    const dot = document.createElement('div'); dot.id = 'demo-dot'
    dot.style.cssText = 'position:fixed;width:22px;height:22px;margin:-11px;border-radius:50%;background:rgba(252,211,77,.65);border:2px solid #fff;z-index:100000;pointer-events:none;left:-50px;top:-50px;transition:transform .15s'
    document.body.append(cap, dot)
    addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px' })
    addEventListener('mousedown', () => (dot.style.transform = 'scale(1.8)')); addEventListener('mouseup', () => (dot.style.transform = 'scale(1)'))
    const st = document.createElement('style'); st.textContent = 'body{padding-bottom:110px}'; document.head.append(st)
  })
  const say = async (step, title, text, seconds) => {
    await overlay()
    await page.evaluate(([s, ti, tx]) => {
      const c = document.getElementById('demo-cap'); c.style.left = document.querySelector('.sidebar') ? '270px' : '20px'
      c.innerHTML = `<div style="color:#fcd34d;font-weight:700;font-size:13px;letter-spacing:.04em">${s}</div><div style="font-weight:700;font-size:19px">${ti}</div><div>${tx}</div>`
    }, [step, title, text])
    if (chapters.at(-1)?.title !== title) chapters.push({ at: Math.round((Date.now() - t0) / 1000), step, title })
    await wait(NARRATE ? 0.9 : seconds ?? Math.max(4.5, text.split(' ').length * 0.34 + 1.5))
  }
  const card = async (title, html, seconds) => {
    await page.evaluate(([ti, h]) => {
      const d = document.createElement('div'); d.id = 'demo-card'
      d.style.cssText = 'position:fixed;inset:0;z-index:100001;display:flex;flex-direction:column;justify-content:center;padding:50px 110px;background:linear-gradient(135deg,#14532d,#052e16);color:#fff;font:21px/1.55 "Segoe UI",sans-serif'
      d.innerHTML = `<h1 style="color:#fcd34d;font-size:36px;margin:0 0 22px">${ti}</h1>${h}`; document.body.append(d)
    }, [title, html])
    chapters.push({ at: Math.round((Date.now() - t0) / 1000), step: '', title })
    await wait(NARRATE ? length(marks.length - 1) + 0.4 : seconds)
    await page.evaluate(() => document.getElementById('demo-card')?.remove())
  }
  const shot = (name) => page.screenshot({ path: path.join(out, 'steps', name + '.png') })
  const go = async (loc) => { await overlay(); const el = loc.first(); await el.scrollIntoViewIfNeeded(); const b = await el.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 18 }); await wait(0.35); await el.click() }
  const type = async (loc, value) => { await go(loc); await loc.first().pressSequentially(value, { delay: 35 }) }
  const scroll = async (px, steps = 14) => { for (let i = 0; i < steps; i++) { await page.evaluate((d) => scrollBy({ top: d, behavior: 'instant' }), px / steps); await wait(0.09) } }
  const top = () => page.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' }))
  const menu = async (name) => { await go(page.locator('.sidebar a.side-link', { hasText: name })); await ready(); await overlay() }
  const byLabel = (label) => page.locator(`xpath=//label[normalize-space()="${label}"]/following-sibling::*[self::input or self::select][1]`)

  await page.goto(BASE); await ready()
  await scene(1)
  await card('AI-Based Fall Armyworm (Lashkari Ali) Detection in Maize', '<p>A walkthrough of the working project for students.</p><p>You will see each step: what you click, what happens, and which technology does the work.</p>', 7)
  await scene(2)
  await card('How the project is built', '<p><b>1. React</b> (website you see) &rarr; <b>2. Node.js + Express</b> (server, login, rules) &rarr; <b>3. MongoDB</b> (stores users, fields, scans)</p><p><b>4. Python + FastAPI</b> runs the AI model <b>YOLOv8</b> on each photo.</p><p><b>5. Open-Meteo</b> gives real weather for the field location.</p><p style="color:#fcd34d">MERN stack + Python AI service</p>', 15)

  await scene(3)
  await say('STEP 1 · HOME PAGE', 'What the project does', 'A farmer photographs a maize plant, the AI looks for Fall Armyworm, the weather is checked, and clear actions are shown.')
  await scroll(650); await say('STEP 1 · HOME PAGE', 'Features and workflow', 'Photo check, weather outlook, alerts, field records, PDF reports, and two languages.', 5)
  await scroll(700); await wait(2.5); await scroll(800); await say('STEP 1 · HOME PAGE', 'Honest limitations', 'The page states what the AI cannot do. A good project always says this clearly.', 6); await shot('01-home')
  await top(); await wait(1.2)
  await scene(4)
  await go(page.getByRole('button', { name: 'Choose colour theme' })); await say('STEP 2 · THEMES', 'Five colour themes', 'Four light themes and one dark theme. The choice is remembered in the browser.', 4)
  await go(page.getByRole('menuitemradio', { name: /Night Scout/ })); await wait(2.5)
  await go(page.getByRole('button', { name: 'Choose colour theme' })); await go(page.getByRole('menuitemradio', { name: /Maize Field/ })); await wait(1)

  await scene(5)
  await go(page.getByRole('link', { name: 'Register' })); await ready()
  await say('STEP 3 · REGISTRATION', 'Create a farmer account', 'Express checks the input and stores the password only as a secure hash in MongoDB.', 4)
  await type(byLabel('Full name'), cfg.farmer.name); await type(byLabel('Email'), cfg.farmer.email); await type(byLabel('Password'), cfg.farmer.password)
  await shot('02-register'); await go(page.locator('form button.btn-primary')); await page.waitForURL('**/app'); await ready()
  await scene(6)
  await say('STEP 4 · DASHBOARD', 'The farmer dashboard', 'A new account has no data, so the app shows zeros and tells you what to do next. No fake statistics.')

  await scene(7)
  await menu('My fields'); await go(page.getByRole('link', { name: 'Add field' })); await ready()
  await say('STEP 5 · ADD A FIELD', 'Register the maize field', 'Location is used for weather. Sowing date is used to calculate crop age and growth stage.', 5)
  await type(byLabel('Field name'), 'North plot'); await type(byLabel('District'), 'Pune'); await type(byLabel('Latitude'), '18.52'); await type(byLabel('Longitude'), '73.85')
  await byLabel('Sowing date').fill(new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10)); await wait(1.2); await shot('03-add-field')
  await go(page.locator('form button.btn-primary')); await page.waitForURL('**/app/fields'); await ready()
  await say('STEP 5 · ADD A FIELD', 'Crop age and stage are automatic', 'The field is 40 days old, so the app estimates the whorl stage. The farmer can correct it.'); await shot('04-fields')

  const scan = async (file, step, intro) => {
    await menu('Scan crop'); await page.locator('main select').selectOption({ label: 'North plot' })
    await say(step, intro[0], intro[1], 5)
    await page.locator('input[type=file]').setInputFiles(file); await wait(1.5); await scroll(250); await wait(1)
    await go(page.getByRole('button', { name: 'Analyse image' })); await page.waitForURL('**/app/scans/**', { timeout: 60000 }); await ready()
    await page.waitForFunction(() => document.querySelectorAll('main img').length === 2); await wait(1)
  }
  await scene(8)
  await scan(FAW, 'STEP 6 · SCAN A PHOTO', ['Upload or capture a photo', 'Choose the field, then upload a photo or open the camera. Express sends the image to the Python AI service.'])
  await scene(9)
  await say('STEP 7 · AI RESULT', 'The AI finds the larva', 'Python checks image quality, then YOLOv8 draws a box around what it finds, with a confidence score.', 8); await shot('05-result')
  await scene(10)
  await scroll(380); await say('STEP 8 · RISK', 'Detection and weather are combined', 'A detected larva means high risk. The weather outlook is shown separately. It is a rule-based index, not a trained prediction.', 10)
  await scene(11)
  await scroll(400); await say('STEP 9 · ADVICE', 'Clear actions for the farmer', 'The app gives practical steps and never prescribes pesticides.', 7); await shot('06-risk-advice')
  await top(); await wait(1)
  const [dl] = await Promise.all([page.waitForEvent('download'), go(page.getByRole('button', { name: 'PDF (English)' }))]); await dl.path()
  await say('STEP 10 · REPORT', 'Download a PDF report', 'Every scan can be saved as a PDF report in English or Marathi.', 5)

  await scene(12)
  await scan(CORN, 'STEP 11 · TEST ANOTHER LEAF', ['A corn leaf with no visible pest', 'Now we scan a close-up of a maize leaf where no pest can be seen.'])
  await say('STEP 11 · TEST ANOTHER LEAF', 'No visible signs found', 'This does not prove the plant is healthy. The farmer should keep checking the crop.', 10); await shot('07-negative')

  await scene(13)
  await menu('Weather'); await page.waitForSelector('.chart-box canvas', { timeout: 30000 }); await wait(1)
  await say('STEP 12 · WEATHER', 'Live seven-day forecast', 'Temperature, humidity and rainfall come from the Open-Meteo service for this field.', 6); await shot('08-weather')
  await scroll(450); await say('STEP 12 · WEATHER', 'Environmental suitability', 'Weather and crop stage give a low, medium or high suitability level. It is clearly labelled as a fallback.', 7)
  await scene(14)
  await menu('History'); await say('STEP 13 · HISTORY', 'Every scan is saved', 'Past results can be reopened or exported as a CSV file.', 5); await shot('09-history')
  await menu('Alerts'); await say('STEP 14 · ALERTS', 'Automatic warnings', 'Detections create alerts. Duplicate alerts are prevented.', 5); await shot('10-alerts')
  await scene(15)
  await menu('Identification guide'); await say('STEP 15 · GUIDE', 'Learn to identify the pest', 'Life cycle, field scouting, traps and integrated pest management.', 5)
  await go(page.locator('.seg button', { hasText: 'मराठी' })); await wait(0.8)
  await say('STEP 16 · MARATHI', 'The whole app works in Marathi', 'One click changes the language for the farmer.', 5); await shot('11-marathi')
  await scroll(500); await wait(2); await top(); await go(page.locator('.seg button', { hasText: 'EN' }))

  await scene(16)
  await go(page.locator('.sidebar .side-link.as-btn')); await ready()
  // signing out lands on either the home or the sign-in page; make sure we are on sign-in
  await wait(1); if (!page.url().endsWith('/login')) { await go(page.getByRole('link', { name: 'Log in' })); await ready() }
  await type(byLabel('Email'), cfg.admin.email); await type(byLabel('Password'), cfg.admin.password)
  await go(page.locator('form button.btn-primary')); await page.waitForURL('**/admin'); await ready()
  await say('STEP 17 · ADMIN', 'Administrator panel', 'The admin has a separate login and sees totals from real records.', 5); await shot('12-admin')
  const tab = async (name, text) => { await go(page.locator('.sidebar-link', { hasText: name })); await ready(); await say('STEP 17 · ADMIN', name, text, 5) }
  await tab('Users', 'Farmers can be enabled or disabled.')
  await tab('Regional analytics', 'Counts by district, only from actual scans.')
  await tab('System & model', 'Shows whether the AI service is running, and the published model information.')

  await scene(17)
  await card('What students should know (be honest in your viva)', '<p>&bull; The AI model is a published YOLOv8 model (SambaGuard-v2), not trained by this project.</p><p>&bull; Its published accuracy (mAP@0.5) is 0.347 overall and 0.726 for larvae: it needs more training.</p><p>&bull; No trained seven-day prediction model yet: real infestation data is needed.</p><p>&bull; Leaf damage percentage is not available yet.</p>', 15)
  await scene(18)
  await card('How to run it on your computer', '<p>1. Install Python 3.10, Node.js and MongoDB.</p><p>2. Make sure the model file is in <b>models/detection/</b>.</p><p>3. Double-click <b>start_project.bat</b>.</p><p>4. Open <b>http://localhost:5000</b> and register.</p><p style="font-size:15px;opacity:.85;margin-top:30px">Photos: Wikimedia Commons, Lagarta do Cartucho (CC BY-SA 4.0) (the clean leaf is a crop of one of these). Details in tests/images/SOURCES.json.</p>', 12)
  if (NARRATE) { await wait(0.3); writeFileSync(path.join(out, 'voice', 'marks.json'), JSON.stringify({ marks, end: now() })) }
  await context.close()
} finally {
  const webm = video ? await video.path().catch(() => null) : null
  await browser?.close()
  server.kill()
  await uploadsCleanup()
  if (webm && chapters.at(-1)?.title.startsWith('How to run')) {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(out, NARRATE ? 'narration_raw.mp4' : 'FAW_Project_Demo.mp4')])
    if (!NARRATE) writeFileSync(path.join(out, 'chapters.json'), JSON.stringify(chapters, null, 2))
    rmSync(tmp, { recursive: true, force: true })
    console.log('recorded', chapters.length, 'chapters')
  }
}
