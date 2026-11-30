// Runs a tint script on a redrawn desktop/scan.js snapshot (see replica.mjs) in headless
// Chromium and reports what it drew: the self-check, each window, the sidebar, the contrast of
// the app's text on each tinted surface. This is how the script is fitted to the app's real
// page without the app. Snapshots stay on the computer they were taken on (they hold your
// session names), so nothing here needs one to be in the repository.
//
//   node tests/page/real-page.mjs <scan.json> [--src tint.js] [--then next.js] [--shot out.png] [--mode light|dark] [--raw]
//
// --src    the script to run (default desktop/tint.js).
// --then   a second script run after the first has settled (what pasting it over the first does).
// --raw    print everything the page measured, not only the checks.
// Exit code 0 when every check passes.
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { runPage } from './headless.mjs'
import { buildReplica } from './replica.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

// Runs in the page, after the scripts have settled. Colors are read the way the page shows
// them: a see-through text color is laid over the background under it.
const MEASURE = `(() => {
  const dab = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  const rgba = css => { dab.clearRect(0, 0, 1, 1); dab.fillStyle = '#000'; dab.fillStyle = css; dab.fillRect(0, 0, 1, 1); return [...dab.getImageData(0, 0, 1, 1).data] }
  const hex = c => '#' + c.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2])
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round((x + 0.05) / (y + 0.05) * 100) / 100 }
  const over = (top, back) => top.slice(0, 3).map((v, i) => v * top[3] / 255 + back[i] * (1 - top[3] / 255))
  // Where nothing solid lies behind a box (the app's sidebar lets the Mac's window show through,
  // which a redrawn page does not have): the app's sidebar color.
  const base = (() => { const probe = document.body.appendChild(document.createElement('i')); probe.style.backgroundColor = 'var(--cds-surface-sidebar, var(--cds-surface-0))'; const c = rgba(getComputedStyle(probe).backgroundColor); probe.remove(); return c[3] === 255 ? c.slice(0, 3) : [0, 0, 0] })()
  // The solid color behind a box: its own background, else the first solid one around it.
  const backOf = el => {
    const layers = []
    for (let at = el; at; at = at.parentElement) {
      const c = rgba(getComputedStyle(at).backgroundColor)
      if (c[3] > 0) layers.push(c)
      if (c[3] === 255) break
    }
    return layers.reverse().reduce((back, layer) => over(layer, back), layers.at(-1)?.[3] === 255 ? [0, 0, 0] : base)
  }
  const inkOn = el => { const back = backOf(el); return { color: hex(over(rgba(getComputedStyle(el).color), back)), back: hex(back), contrast: contrast(over(rgba(getComputedStyle(el).color), back), back) } }
  const box = el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(v => Math.round(v * 10) / 10) }
  const shown = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
  const tint = window.__windowTint
  const panels = [...document.querySelectorAll('.epitaxy-chat-panel')].filter(shown).map(panel => {
    const look = getComputedStyle(panel)
    const vars = Object.fromEntries(['--cds-surface-0', '--cds-surface-1', '--cds-surface-2', '--cds-surface-3', '--cds-page-bg'].map(name => [name, look.getPropertyValue(name).trim()]))
    const r = panel.getBoundingClientRect()
    // What you look at: the solid color at five points down the middle of the window.
    const seen = [0.15, 0.3, 0.5, 0.7, 0.85].map(share => {
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * share)
      return top && panel.contains(top) ? hex(backOf(top)) : null
    })
    const ringHost = panel.closest('[data-wt-ring]') ?? [...document.querySelectorAll('[data-wt-ring]')].find(host => host.contains(panel) || panel.contains(host))
    const ring = ringHost ? getComputedStyle(ringHost, '::after') : null
    const editor = panel.querySelector('[data-cds="ChatComposerEditor"], .ProseMirror, textarea')
    const composer = panel.querySelector('[data-cds="ChatComposer"]')
    const texts = [...panel.querySelectorAll('[data-cds="Prose"], [data-cds="AssistantMessage"], [data-cds="UserMessage"], [data-cds="ChatComposerEditor"]')].filter(shown).slice(0, 40).map(inkOn)
    return {
      sid: panel.querySelector('[data-session-id]')?.getAttribute('data-session-id') ?? null,
      box: box(panel), marks: [...panel.attributes].filter(a => a.name.startsWith('data-wt-')).map(a => a.name), vars, seen,
      // The tint mark sits on the box that paints the window: the window itself, or its tile.
      tintBox: (el => (el ? box(el) : null))(panel.closest('[data-wt-tint]')),
      ring: ring && ringHost ? { host: box(ringHost), hostRadius: getComputedStyle(ringHost).borderTopLeftRadius, isOnTint: ringHost.hasAttribute('data-wt-tint'), reads: contrast(rgba(ring.borderTopColor), backOf(ringHost)), isStrong: ring.borderTopWidth === '2.5px', content: ring.content, inset: [ring.top, ring.right, ring.bottom, ring.left], border: ring.borderTopWidth + ' ' + ring.borderTopColor, shadow: ring.boxShadow, radius: ring.borderTopLeftRadius } : null,
      composer: composer ? { box: box(composer), back: hex(backOf(composer)) } : null,
      editor: editor ? inkOn(editor) : null,
      lowestTextContrast: texts.length ? Math.min(...texts.map(t => t.contrast)) : null, textsChecked: texts.length,
    }
  })
  const rows = [...document.querySelectorAll('[data-row-key]')].filter(shown).map(row => {
    const label = row.querySelector('[data-row-label]') ?? row
    // A filled thread: what its title has without the fill (on what lies behind the filled box).
    const pill = [row, ...row.querySelectorAll('[data-wt-pill]')].find(el => el.hasAttribute('data-wt-pill') && !!el.style.backgroundColor)
    const words = label.querySelector('.truncate') ?? label
    const had = pill ? (behind => contrast(over(rgba(getComputedStyle(words).color), behind), behind))(pill.parentElement ? backOf(pill.parentElement) : base) : null
    return { had, key: row.getAttribute('data-row-key').replace(/[0-9a-f]{6,}/gi, '…'), marks: [...row.attributes, ...[...row.querySelectorAll('*')].flatMap(el => [...el.attributes])].filter(a => a.name.startsWith('data-wt-')).map(a => a.name), isFilled: [row, ...row.querySelectorAll('[data-wt-pill]')].some(el => el.hasAttribute('data-wt-pill') && !!el.style.backgroundColor), ...inkOn(label.querySelector('.truncate') ?? label) }
  })
  const marked = name => document.querySelectorAll('[' + name + ']').length
  const notice = document.getElementById('window-tint-notice')
  return {
    isRunning: !!tint, health: tint?.health ?? null, notice: tint?.notice ?? (notice && !notice.hidden ? notice.textContent : null),
    windows: tint?.windows ?? null, paints: tint?.paints ?? null,
    marks: Object.fromEntries(['data-wt-win', 'data-wt-tint', 'data-wt-ring', 'data-wt-row', 'data-wt-open', 'data-wt-pill', 'data-wt-icon', 'data-wt-band'].map(name => [name, marked(name)])),
    panels, rows,
    // The app's own surfaces, read where no tint is: on the page's body.
    appSurfaces: ['--cds-surface-0', '--cds-surface-1', '--cds-surface-2', '--cds-surface-3', '--cds-page-bg'].map(name => { const probe = document.body.appendChild(document.createElement('i')); probe.style.backgroundColor = 'var(' + name + ')'; const c = hex(rgba(getComputedStyle(probe).backgroundColor)); probe.remove(); return c }),
    appPopover: (() => { const probe = document.body.appendChild(document.createElement('i')); probe.style.backgroundColor = 'var(--cds-surface-popover)'; const c = rgba(getComputedStyle(probe).backgroundColor); probe.remove(); return c[3] === 255 ? hex(c) : null })(),
    leftovers: { sheet: !!document.getElementById('window-tint'), probe: !!document.getElementById('window-tint-probe'), important: [...document.querySelectorAll('[style*="important"]')].length },
  }
})()`

// The page: the replica, then the script(s), then the measuring once they have settled.
const stage = (scripts, waitMs) => `(async () => {
  const wait = ms => new Promise(done => setTimeout(done, ms))
  // The app shows a conversation from its end: scroll each one there, as in the app.
  for (const el of document.querySelectorAll('[data-epitaxy-transcript-region], [data-epitaxy-transcript-region] *')) if (el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY)) el.scrollTop = el.scrollHeight
  const threw = []
  for (const source of ${JSON.stringify(scripts)}) {
    try { (0, eval)(source) } catch (error) { threw.push(String(error?.stack ?? error)) }
    await wait(${waitMs})
  }
  // A headless page does not move the app's color transitions on (the message box has one of
  // 0.2s): each is taken to its end, which is what the app shows a moment later.
  for (const moving of document.getAnimations()) if (moving instanceof CSSTransition) moving.finish()
  return { threw, ...${MEASURE} }
})()`

export const runOnScan = (scan, { src = join(root, 'desktop/tint.js'), then = null, mode = null, screenshot = null, waitMs = 4500 } = {}) => {
  const report = typeof scan === 'string' ? JSON.parse(readFileSync(scan, 'utf8')) : scan
  const scripts = [src, then].filter(Boolean).map(path => readFileSync(path, 'utf8'))
  const html = buildReplica(report, { mode })
  return runPage({ html, script: stage(scripts, waitMs), size: report.viewport ?? [1440, 900], screenshot, settle: waitMs * scripts.length + 3000 })
}

// The checks a healthy tint passes on a snapshot with at least one window.
export const check = out => {
  const fails = []
  const say = (isOk, line) => { if (!isOk) fails.push(line) }
  say(out.threw.length === 0, `the script threw: ${out.threw.join(' | ')}`)
  say(out.isRunning, 'the script is not running')
  say(out.health && Object.keys(out.health).length === 0, `the self-check switched off: ${JSON.stringify(out.health)}`)
  say(!out.notice, `a notice is on the page: ${out.notice}`)
  say(out.panels.length > 0, 'the snapshot has no window')
  say((out.windows?.length ?? 0) === out.panels.length, `${out.windows?.length ?? 0} of ${out.panels.length} windows got a tint`)
  for (const [i, panel] of out.panels.entries()) {
    say(panel.tintBox !== null, `window ${i + 1}: no tint mark`)
    say(new Set(panel.seen.filter(Boolean)).size > 0 && panel.seen.filter(Boolean).every(color => !out.appSurfaces.includes(color)), `window ${i + 1}: the app's own surface color shows in the conversation (${panel.seen.join(' ')})`)
    say(panel.ring !== null, `window ${i + 1}: no ring`)
    // On the tinted tile the ring has the tile's own corners and is seen on the tint.
    if (panel.ring?.isOnTint) {
      say(panel.ring.radius === panel.ring.hostRadius, `window ${i + 1}: the ring's corners (${panel.ring.radius}) are not the tile's (${panel.ring.hostRadius})`)
      say(panel.ring.reads >= (panel.ring.isStrong ? 3 : 2) - 0.01, `window ${i + 1}: the ring reads ${panel.ring.reads} on its window's tint`)
    }
    say(!panel.composer || !out.appSurfaces.includes(panel.composer.back), `window ${i + 1}: the bottom area shows the app's own color (${panel.composer?.back})`)
    say(panel.lowestTextContrast === null || panel.lowestTextContrast >= 4.5, `window ${i + 1}: text contrast ${panel.lowestTextContrast} is under 4.5`)
    // Where a tile paints the window, the message box takes the window's tint too.
    if (panel.ring?.isOnTint) say(!panel.editor || panel.editor.back !== out.appPopover, `window ${i + 1}: the message box still has the app's own color (${panel.editor?.back})`)
    say(!panel.editor || panel.editor.contrast >= 4.5, `window ${i + 1}: the message box text contrast ${panel.editor?.contrast} is under 4.5`)
  }
  // The thread of the window you are in has a fill: its title must read on it (4.5; a title the
  // app itself shows fainter than that may lose 6% of what it has).
  for (const row of out.rows.filter(row => row.isFilled)) say(row.contrast >= Math.min(4.5, row.had * 0.94) - 0.02, `sidebar: the title on the filled thread reads ${row.contrast} (${row.color} on ${row.back}); without the fill it has ${row.had}`)
  return fails
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2)
  const take = flag => (args.includes(flag) ? args.splice(args.indexOf(flag), 2)[1] : null)
  const isRaw = args.includes('--raw') && args.splice(args.indexOf('--raw'), 1)
  const src = take('--src'), then = take('--then'), shot = take('--shot'), mode = take('--mode')
  if (args.length !== 1) {
    console.error('Usage: node tests/page/real-page.mjs <scan.json> [--src tint.js] [--then next.js] [--shot out.png] [--mode light|dark] [--raw]')
    process.exit(2)
  }
  const out = runOnScan(resolve(args[0]), { ...(src ? { src: resolve(src) } : {}), then: then ? resolve(then) : null, mode, screenshot: shot ? resolve(shot) : null })
  const fails = check(out)
  if (isRaw) console.log(JSON.stringify(out, null, 1))
  else console.log(JSON.stringify({ health: out.health, notice: out.notice, windows: out.windows, marks: out.marks, panels: out.panels.map(({ sid, ...rest }) => rest), leftovers: out.leftovers, rowsWithMarks: out.rows.filter(row => row.marks.length).length, rows: out.rows.length }, null, 1))
  console.log(fails.length === 0 ? 'PASS' : `FAIL\n${fails.map(line => '  ' + line).join('\n')}`)
  process.exit(fails.length === 0 ? 0 : 1)
}
