// Redraws a desktop/scan.js snapshot as a plain web page, outside the Claude app: the same boxes
// and the same style sheets, so desktop/tint.js can be run and tested against the app's real
// layout without the app.
//
//   node tests/page/replica.mjs <scan.json> <out.html> [--keep-tint] [--mode light|dark]
//
// By default the replica is the app's own look: what a running tint had drawn is taken out
// (its marks, its style sheet and its inline styles, which are the only "!important" ones).
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const quote = text => String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const unquote = text => text.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

// Inline declarations a running tint had set: it writes every one with "!important", the app none.
const withoutTintStyle = style => unquote(style).split(';').map(part => part.trim())
  .filter(part => part && !/!\s*important$/i.test(part)).join('; ')

// A running tint's own boxes: its hidden color probe and its one-line notice.
const withoutTintBoxes = html => html
  .replace(/<i id="window-tint-probe"[^>]*><\/i>/g, '')
  .replace(/<div id="window-tint-notice"[^>]*>[\s\S]*?<\/button><\/div>/g, '')

export const stripTint = html => withoutTintBoxes(html)
  .replace(/ data-wt-[a-z-]+="[^"]*"/g, '')
  .replace(/ style="([^"]*)"/g, (_, style) => {
    const kept = withoutTintStyle(style)
    return kept ? ` style="${quote(kept)}"` : ''
  })

export const buildReplica = (report, { keepTint = false, mode = null } = {}) => {
  if (report?.['tint-scan'] !== 2) throw new Error('Not a tint scan (version 2) snapshot.')
  const root = { ...report.root }
  if (mode) root['data-mode'] = mode
  if (!keepTint) for (const name of Object.keys(root)) if (name.startsWith('data-wt-')) delete root[name]
  const sheets = report.sheets
    .filter(sheet => sheet.text && (keepTint || sheet.id !== 'window-tint'))
    .map(sheet => {
      const css = sheet.text.replace(/<\/style/gi, '<\\/style')
      const media = sheet.media && sheet.media !== 'all' ? ` media="${quote(sheet.media)}"` : ''
      return `<style data-replica-sheet="${quote(sheet.href ?? sheet.owner ?? '')}"${media}>\n${css}\n</style>`
    })
  const attrs = Object.entries(root).map(([name, value]) => ` ${name}="${quote(value)}"`).join('')
  // The app repeats the mode on boxes inside the page (each window has its own): all follow.
  const inMode = html => (mode ? html.replace(/ data-mode="(?:dark|light)"/g, ` data-mode="${quote(mode)}"`) : html)
  const body = inMode(keepTint ? report.html : stripTint(report.html))
  return `<!doctype html>
<html${attrs}>
<head>
<meta charset="utf-8">
<meta name="replica-of" content="${quote(report.app ?? 'unknown app')} · ${quote(report.at ?? '')} · ${report.viewport?.join('x')}">
${sheets.join('\n')}
</head>
${body}
</html>
`
}

// How close the replica sits to the app: each box against the place the scan measured for it.
// Runs in the page; returns { boxes, close, share, worst }.
export const FIDELITY = `(() => {
  const all = [...document.querySelectorAll('[data-scan-box]')]
  let close = 0
  const worst = []
  for (const el of all) {
    const [x, y, w, h] = el.getAttribute('data-scan-box').split(',').map(Number)
    const r = el.getBoundingClientRect()
    const off = Math.max(Math.abs(r.left - x), Math.abs(r.top - y), Math.abs(r.width - w), Math.abs(r.height - h))
    if (off <= 2) close++
    else worst.push({ off: Math.round(off), tag: el.tagName.toLowerCase(), cls: String(el.getAttribute('class') ?? '').slice(0, 60), was: [x, y, w, h], is: [r.left, r.top, r.width, r.height].map(Math.round) })
  }
  worst.sort((a, b) => b.off - a.off)
  return { boxes: all.length, close, share: all.length ? Math.round(close / all.length * 1000) / 10 : 0, worst: worst.slice(0, 12) }
})()`

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [from, to, ...flags] = process.argv.slice(2)
  if (!from || !to) {
    console.error('Usage: node tests/page/replica.mjs <scan.json> <out.html> [--keep-tint] [--mode light|dark]')
    process.exit(2)
  }
  const mode = flags.includes('--mode') ? flags[flags.indexOf('--mode') + 1] : null
  const report = JSON.parse(readFileSync(from, 'utf8'))
  writeFileSync(to, buildReplica(report, { keepTint: flags.includes('--keep-tint'), mode }))
  console.log(`Replica of ${report.app ?? 'unknown app'} (${report.viewport?.join('x')}) written to ${to}`)
}
