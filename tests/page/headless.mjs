// Runs a page in headless Chromium and reads back what a script in the page reports. No
// packages: it uses the chrome-headless-shell that Playwright keeps on this computer, never the
// user's own Chrome. Missing? Install one with: npx playwright install chromium-headless-shell
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const findShell = () => {
  if (process.env.TINT_HEADLESS_SHELL) return process.env.TINT_HEADLESS_SHELL
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), process.platform === 'darwin' ? 'Library/Caches/ms-playwright' : '.cache/ms-playwright')
  if (!existsSync(cache)) return null
  const builds = readdirSync(cache).filter(name => name.startsWith('chromium_headless_shell-'))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
  for (const build of builds) {
    for (const folder of readdirSync(join(cache, build))) {
      for (const name of ['chrome-headless-shell', 'headless_shell']) {
        const path = join(cache, build, folder, name)
        if (existsSync(path)) return path
      }
    }
  }
  return null
}

const OUT = 'tint-page-out'

// html: the page. script: JavaScript run after load; its value (awaited) comes back as JSON.
// screenshot: a PNG path to also save. size: [width, height] of the window.
export const runPage = ({ html, script = 'null', size = [1280, 800], screenshot = null, settle = 1500 }) => {
  const shell = findShell()
  if (!shell) throw new Error('No chrome-headless-shell found. Install one: npx playwright install chromium-headless-shell')
  const work = mkdtempSync(join(tmpdir(), 'tint-page-'))
  try {
    const page = join(work, 'page.html')
    const driver = `<script>
addEventListener('load', async () => {
  let out
  try { out = { value: await (0, eval)(${JSON.stringify(script)}) } } catch (error) { out = { threw: String(error?.stack ?? error) } }
  const pre = document.createElement('script'); pre.type = 'application/json'; pre.id = '${OUT}'
  pre.textContent = JSON.stringify(out).replace(/</g, '\\\\u003c'); document.documentElement.appendChild(pre)
})
</script>`
    writeFileSync(page, html.includes('</html>') ? html.replace(/<\/html>\s*$/, `${driver}</html>`) : html + driver)
    const base = ['--headless', '--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=2', `--user-data-dir=${join(work, 'profile')}`,
      `--window-size=${size[0]},${size[1]}`, `--virtual-time-budget=${settle}`]
    const url = pathToFileURL(page).href
    const dom = execFileSync(shell, [...base, '--dump-dom', url], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] })
    if (screenshot) execFileSync(shell, [...base, `--screenshot=${screenshot}`, url], { stdio: 'ignore' })
    const found = dom.match(new RegExp(`<script type="application/json" id="${OUT}">([\\s\\S]*?)</script>`))
    if (!found) throw new Error('The page did not report back (its script never finished).')
    const out = JSON.parse(found[1])
    if ('threw' in out) throw new Error(`The page script threw: ${out.threw}`)
    return out.value
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [file, shot] = process.argv.slice(2)
  const { FIDELITY } = await import('./replica.mjs')
  const html = readFileSync(file, 'utf8')
  const size = html.match(/name="replica-of" content="[^"]*· (\d+)x(\d+)"/)?.slice(1).map(Number) ?? [1280, 800]
  console.log(JSON.stringify(runPage({ html, script: FIDELITY, size, screenshot: shot ?? null }), null, 1))
}
