// Runs the page checks (tests/page/*.html) in headless Chromium, with no server: each page runs
// the real desktop/tint.js on a mock of the app's page and lists its checks.
//
//   node tests/page/run.mjs                          every page check, on desktop/tint.js
//   node tests/page/run.mjs --src old-tint.js        on another copy of the script (a before check)
//   node tests/page/run.mjs --shot out/ layout-check.html    one page, with a picture of it
//
// Exit code 0 when every page says PASS.
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { runPage } from './headless.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../..')

// Waits (in the page) until the page's own script has set its title to PASS or FAIL.
const WAIT = `new Promise(done => {
  const look = () => (document.title === 'running' ? setTimeout(look, 100) : done({ title: document.title, result: document.getElementById('result').textContent }))
  look()
})`

// settle: the page's own time (it is run fast-forward), longer than every wait in the page.
export const runCheck = (page, { src = join(root, 'desktop/tint.js'), settle = 15_000, screenshot = null, size = [1440, 1160] } = {}) => {
  const script = readFileSync(src, 'utf8')
  const hand = `<script>window.__TINT_SRC = ${JSON.stringify(script).replace(/</g, '\\u003c')}</script>`
  const html = readFileSync(page, 'utf8').replace('<head>', () => `<head>\n${hand}`)
  return runPage({ html, script: WAIT, settle, screenshot, size })
}

export const pages = () => readdirSync(here).filter(name => name.endsWith('.html')).sort().map(name => join(here, name))

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2)
  const take = flag => (args.includes(flag) ? args.splice(args.indexOf(flag), 2)[1] : null)
  const src = take('--src'), shots = take('--shot')
  if (shots) mkdirSync(shots, { recursive: true })
  const list = args.length > 0 ? args.map(name => resolve(here, name)) : pages()
  let isPass = true
  for (const page of list) {
    const screenshot = shots ? join(resolve(shots), basename(page, '.html') + '.png') : null
    const out = runCheck(page, { ...(src ? { src: resolve(src) } : {}), screenshot })
    if (out.title !== 'PASS') isPass = false
    console.log(`${out.title}  ${basename(page)}\n${out.result.split('\n').map(line => '  ' + line).join('\n')}\n`)
  }
  process.exit(isPass ? 0 : 1)
}
