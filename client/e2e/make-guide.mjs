// Renders documentation/demo/guide.html to PDF with the installed Chrome.
import { chromium } from 'playwright-core'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'documentation', 'demo')
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
await page.goto(pathToFileURL(path.join(dir, 'guide.html')).href, { waitUntil: 'networkidle' })
const broken = await page.$$eval('img', (a) => a.filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src')))
if (broken.length) console.log('missing images:', broken.join(', '))
await page.pdf({ path: path.join(dir, 'Student_Guide.pdf'), format: 'A4', printBackground: true, margin: { top: '14mm', bottom: '14mm', left: '14mm', right: '14mm' } })
await browser.close()
