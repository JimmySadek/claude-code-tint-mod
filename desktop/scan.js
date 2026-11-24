// window-tint desktop scan: a look-only snapshot of the Claude desktop app's page, for when an
// app update breaks desktop/tint.js. It changes nothing on the page and sends nothing anywhere:
// the snapshot goes to your clipboard only.
//
// How to use: open the desktop app's DevTools with ⌥⌘I, choose Console, paste this script, press
// Enter. If the Console first asks you to type "allow pasting", type it, press Enter, then paste
// again. The snapshot is copied to your clipboard as JSON.
//
// What the snapshot holds:
//   - the page's boxes (tags, classes, data attributes), where each sits and its colors;
//   - the page's style sheets, so the page can be drawn again outside the app for tests;
//   - what desktop/tint.js had found, when it is running.
// What it leaves out: conversations. Text inside a conversation, a message box or code is
// replaced by "x" letters, and long lists there are cut short. Link targets, pictures and form
// values are dropped. Sidebar titles and button labels are kept: the tint reads them.
(() => {
  const LIVE = 'tint-colors '
  const MAX_ATTR = 300, MAX_STYLE = 2000, MAX_LIVE = 40000, MAX_TEXT = 160, MAX_KIDS = 8, MAX_JSON = 14_000_000
  // Where conversations and typed text live: scrubbed and cut short.
  const PRIVATE = [
    '[data-epitaxy-transcript-region]', '.epitaxy-chat-panel-body', '[data-autoscroll-container]',
    '.cm-editor', '[contenteditable="true"]', '[contenteditable=""]', '.prose', 'pre', 'code', 'textarea', '.xterm',
  ].join(', ')
  const SPOKEN = new Set(['title', 'aria-label', 'alt', 'placeholder', 'aria-description', 'aria-valuetext', 'data-tooltip', 'data-title'])
  const DROPPED = new Set(['href', 'src', 'srcset', 'poster', 'value', 'action', 'data-src', 'xlink:href'])
  const SKIPPED = new Set(['SCRIPT', 'NOSCRIPT', 'LINK', 'META', 'BASE', 'TITLE'])
  const HOLLOW = new Set(['SVG', 'CANVAS', 'VIDEO', 'AUDIO', 'IFRAME', 'OBJECT', 'EMBED', 'PICTURE', 'WEBVIEW'])
  const VOID = new Set(['AREA', 'BR', 'COL', 'HR', 'IMG', 'INPUT', 'SOURCE', 'TRACK', 'WBR'])
  const problems = []
  const attempt = (name, fn, fallback) => { try { return fn() } catch (error) { problems.push(`${name}: ${String(error).slice(0, 200)}`); return fallback } }
  const esc = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const quote = text => esc(text).replace(/"/g, '&quot;')
  const scrub = text => text.replace(/[\p{L}\p{N}]/gu, 'x')
  const isLive = value => typeof value === 'string' && value.startsWith(LIVE)
  const round = n => Math.round(n * 10) / 10

  // A panel with none of the known conversation boxes: its largest scrolling box stands in.
  const privateRoots = new Set()
  attempt('private roots', () => {
    for (const panel of document.querySelectorAll('.epitaxy-chat-panel')) {
      if (panel.querySelector(PRIVATE)) continue
      let best = null, most = 0
      for (const el of panel.querySelectorAll('*')) {
        if (el.scrollHeight <= el.clientHeight * 1.5 || el.clientHeight < 80) continue
        const size = (el.textContent || '').length
        if (size > most) { most = size; best = el }
      }
      if (best) privateRoots.add(best)
    }
  })
  const isPrivate = el => privateRoots.has(el) || attempt('matches', () => el.matches(PRIVATE), false)

  let elements = 0, scrubbed = 0, pruned = 0
  const iframes = []
  const facts = el => {   // where it sits and how it is painted, as the app drew it
    const r = el.getBoundingClientRect()
    if (r.width === 0 && r.height === 0) return ''
    const cs = getComputedStyle(el)
    const look = [cs.backgroundColor, cs.color, cs.borderTopLeftRadius, cs.display, cs.position, cs.overflowY,
      cs.outlineStyle === 'none' ? '' : `${cs.outlineWidth} ${cs.outlineColor}`, cs.boxShadow === 'none' ? '' : cs.boxShadow.slice(0, 120),
      cs.borderTopWidth === '0px' ? '' : `${cs.borderTopWidth} ${cs.borderTopColor}`, cs.fontSize, cs.fontWeight, cs.opacity].join('|')
    return ` data-scan-box="${round(r.left)},${round(r.top)},${round(r.width)},${round(r.height)}" data-scan-look="${quote(look)}"`
  }
  const attrs = (el, hidden) => {
    let out = ''
    for (const { name, value } of el.attributes) {
      if (name.startsWith('on') || name.startsWith('data-scan-')) continue
      let text = value
      if (DROPPED.has(name)) text = ''
      else if (isLive(value)) text = value.slice(0, MAX_LIVE)
      else if (name === 'style') text = value.slice(0, MAX_STYLE)
      else if (SPOKEN.has(name)) text = (hidden ? scrub(value) : value).slice(0, MAX_ATTR)
      else text = value.slice(0, name === 'class' ? 1200 : MAX_ATTR)
      out += ` ${name}="${quote(text)}"`
    }
    return out
  }
  const kids = (node, hidden, depth) => {
    let list = [...node.childNodes]
    let note = ''
    if (hidden) {
      const boxes = list.filter(child => child.nodeType === 1)
      if (boxes.length > MAX_KIDS) {
        const keep = new Set([...boxes.slice(0, 3), ...boxes.slice(-5)])
        pruned += boxes.length - keep.size
        note = `<!-- ${boxes.length - keep.size} of ${boxes.length} boxes left out -->`
        list = list.filter(child => child.nodeType !== 1 || keep.has(child))
      }
    }
    return list.map(child => ser(child, hidden, depth + 1)).join('') + note
  }
  const ser = (node, hidden, depth) => {
    if (node.nodeType === 3) {
      const text = node.data
      if (!text.trim()) return text.length ? ' ' : ''
      if (hidden) { scrubbed++; return esc(scrub(text).slice(0, 80)) }
      // Outside a conversation only short text is kept (titles, labels, buttons); a long run is scrubbed too.
      if (text.length > MAX_TEXT) { scrubbed++; return esc(scrub(text).slice(0, 80)) }
      return esc(text)
    }
    if (node.nodeType !== 1) return ''
    const tag = node.tagName.toUpperCase()
    if (SKIPPED.has(tag)) return ''
    const name = node.tagName.toLowerCase()
    // The page's own style sheets are taken whole below; one inside a mod's drawing is kept here.
    if (tag === 'STYLE') return node.getRootNode() instanceof ShadowRoot ? `<style>${(node.textContent || '').slice(0, 20000).replace(/<\/style/gi, '')}</style>` : ''
    elements++
    const inside = hidden || isPrivate(node)
    const open = `<${name}${attrs(node, inside)}${inside && depth > 40 ? '' : attempt('facts', () => facts(node), '')}`
    if (tag === 'IFRAME' || tag === 'WEBVIEW') {
      iframes.push({ tag: name, box: attempt('iframe box', () => { const r = node.getBoundingClientRect(); return [round(r.left), round(r.top), round(r.width), round(r.height)] }, null),
        hasDocument: attempt('iframe doc', () => !!node.contentDocument, false) })
    }
    if (VOID.has(tag)) return `${open}>`
    if (HOLLOW.has(tag)) {
      const small = tag === 'SVG' && node.outerHTML.length < 700 && !inside ? node.innerHTML : ''
      return `${open}>${small}</${name}>`
    }
    const shadow = node.shadowRoot ? `<template shadowrootmode="open">${kids(node.shadowRoot, inside, depth)}</template>` : ''
    return `${open}>${shadow}${kids(node, inside, depth)}</${name}>`
  }

  const rootAttrs = el => Object.fromEntries([...el.attributes].map(a => [a.name, a.value.slice(0, MAX_ATTR)]))
  const html = attempt('page', () => `<body${attrs(document.body, false)}>${kids(document.body, false, 0)}</body>`, '')

  // Style sheets, whole: with them the snapshot can be drawn again outside the app.
  const sheets = []
  attempt('sheets', () => {
    for (const sheet of [...document.styleSheets, ...(document.adoptedStyleSheets ?? [])]) {
      const entry = { href: sheet.href ?? null, media: sheet.media?.mediaText ?? '', owner: sheet.ownerNode?.tagName ?? 'adopted', id: sheet.ownerNode?.id ?? '' }
      try {
        const rules = [...sheet.cssRules]
        entry.rules = rules.length
        entry.text = rules.map(rule => rule.cssText).join('\n')
      } catch (error) { entry.unreadable = String(error).slice(0, 120) }
      sheets.push(entry)
    }
  })

  // The colors the page works with, on the page root and in each window.
  const WANTED = /^--(cds-(surface|page|clay|text|border|fill|bg)|epitaxy|tiles|engine|session-rail|wt)/
  const varsOf = el => attempt('vars', () => {
    const cs = getComputedStyle(el), out = {}
    for (const name of cs) if (WANTED.test(name)) out[name] = cs.getPropertyValue(name).trim().slice(0, 120)
    for (const name of ['--cds-surface-0', '--cds-surface-1', '--cds-surface-2', '--cds-surface-3', '--cds-page-bg', '--cds-clay', '--epitaxy-transcript-surface']) {
      out[name] ??= cs.getPropertyValue(name).trim().slice(0, 120)
    }
    return out
  }, {})
  const count = selector => attempt(selector, () => document.querySelectorAll(selector).length, -1)
  const tally = (selector, key) => attempt(selector, () => {
    const out = {}
    for (const el of document.querySelectorAll(selector)) { const k = key(el); out[k] = (out[k] ?? 0) + 1 }
    return out
  }, {})
  // What desktop/tint.js looks for today, and what may have replaced it.
  const SELECTORS = [
    '.epitaxy-chat-panel', '[data-session-id]', '.epitaxy-chat-panel [data-session-id]', '.epitaxy-prompt', '[data-cds="ChatComposer"]',
    '[data-cds="ChatComposer"] .bg-surface-3', '.bg-surface-3', '.rounded-composer', '[data-cds="ChatComposerEditor"]',
    '[data-row-key]', '[data-row-key^="code:"]', '[data-row-label]', '[data-row-key^="label:project-"]', '[data-row-key^="epitaxy-project:"]',
    '[data-row-key^="label:"]', '[class*="group/section"]', '[data-group-section]', '[data-group-toggle]', '[data-row-key] .group',
    '[data-engine-site]', '[data-engine-site="AbovePrompt"]', '[data-plugin-drawn]', '[data-cds="WorkingMark"]', 'svg[data-cds="Spark"]',
    '.dframe-root', '.dframe-pane-host', '[data-split]', '[data-pane-overlay]', '[data-focused]', '[data-epitaxy-transcript-region]',
    '.epitaxy-chat-panel-body', '[data-epitaxy-chat-column]', '[data-engine-backdrop]', '[data-engine-glass]', 'iframe', 'webview',
  ]
  const panels = attempt('panels', () => [...document.querySelectorAll('.epitaxy-chat-panel')].map(panel => {
    const r = panel.getBoundingClientRect()
    const chain = []
    for (let up = panel.parentElement; up && up !== document.documentElement; up = up.parentElement) {
      const b = up.getBoundingClientRect(), cs = getComputedStyle(up)
      chain.push({ tag: up.tagName.toLowerCase(), cls: (typeof up.className === 'string' ? up.className : '').slice(0, 160),
        data: [...up.attributes].filter(a => a.name.startsWith('data-') && !a.name.startsWith('data-wt')).map(a => a.name).join(' '),
        box: [round(b.left), round(b.top), round(b.width), round(b.height)], display: cs.display, position: cs.position, overflow: `${cs.overflowX} ${cs.overflowY}`,
        radius: cs.borderTopLeftRadius, bg: cs.backgroundColor, panels: up.querySelectorAll('.epitaxy-chat-panel').length })
    }
    return { box: [round(r.left), round(r.top), round(r.width), round(r.height)], sid: panel.querySelector('[data-session-id]')?.getAttribute('data-session-id') ?? null,
      data: Object.fromEntries([...panel.attributes].filter(a => a.name.startsWith('data-')).map(a => [a.name, a.value.slice(0, 80)])), vars: varsOf(panel), chain }
  }), [])
  const tint = attempt('tint', () => (window.__windowTint ? {
    paints: window.__windowTint.paints, windows: window.__windowTint.windows, status: window.__windowTint.status ?? null,
    health: window.__windowTint.health ?? null, notice: window.__windowTint.notice ?? null,
    marks: Object.fromEntries(['data-wt-win', 'data-wt-tint', 'data-wt-ring', 'data-wt-row', 'data-wt-open', 'data-wt-pill', 'data-wt-icon', 'data-wt-band'].map(mark => [mark, count(`[${mark}]`)])),
  } : null), null)

  // Where the keyboard is: the tint rings the window you are in.
  const focus = attempt('focus', () => {
    const el = document.activeElement
    if (!el || el === document.body) return null
    const all = [...document.querySelectorAll('.epitaxy-chat-panel')]
    return { tag: el.tagName.toLowerCase(), cls: (typeof el.className === 'string' ? el.className : '').slice(0, 160),
      data: [...el.attributes].filter(a => a.name.startsWith('data-')).map(a => a.name).join(' '),
      panel: all.indexOf(el.closest('.epitaxy-chat-panel')), row: el.closest('[data-row-key]')?.getAttribute('data-row-key')?.slice(0, 80) ?? null }
  }, null)

  const report = {
    'tint-scan': 2,
    app: navigator.userAgent.match(/Claude\/[\d.]+/)?.[0] ?? null,
    agent: navigator.userAgent,
    at: new Date().toISOString(),
    place: `${location.origin}${location.pathname}`.slice(0, 200),
    viewport: [innerWidth, innerHeight], pixelRatio: devicePixelRatio,
    isTop: window === top,
    root: rootAttrs(document.documentElement), body: rootAttrs(document.body),
    rootVars: varsOf(document.documentElement),
    counts: Object.fromEntries(SELECTORS.map(selector => [selector, count(selector)])),
    rowKeys: tally('[data-row-key]', el => el.getAttribute('data-row-key').replace(/[:-].*$/, m => m[0]).slice(0, 40)),
    rowKeyStarts: tally('[data-row-key]', el => el.getAttribute('data-row-key').split(':').slice(0, 2).join(':').replace(/[0-9a-f]{8}-[0-9a-f-]{20,}/g, '<id>').replace(/\/.*$/, '/<path>').slice(0, 60)),
    cds: tally('[data-cds]', el => el.getAttribute('data-cds')),
    drawn: tally('[data-plugin-drawn]', el => `${el.getAttribute('data-plugin-drawn')}${el.shadowRoot ? '' : ' (no open shadow root)'}`),
    sites: tally('[data-engine-site]', el => el.getAttribute('data-engine-site')),
    panels, tint, focus, iframes, problems,
    stats: null, sheets, html,
  }
  report.stats = { elements, scrubbed, pruned, htmlBytes: html.length, sheetBytes: sheets.reduce((sum, sheet) => sum + (sheet.text?.length ?? 0), 0) }
  let json = JSON.stringify(report)
  // Too large for a clipboard: the biggest linked style sheets go first (they are also in the app's files).
  for (const sheet of [...sheets].filter(each => each.href && each.text).sort((a, b) => b.text.length - a.text.length)) {
    if (json.length <= MAX_JSON) break
    sheet.dropped = sheet.text.length
    delete sheet.text
    json = JSON.stringify(report)
  }
  const size = `${Math.round(json.length / 1024)} KB`
  const summary = `${report.counts['.epitaxy-chat-panel']} window(s), ${report.counts['[data-row-key^="code:"]']} sidebar thread(s), ${elements} boxes, ${size}`
  if (typeof copy === 'function') {
    copy(json)
    return `✅ tint scan copied (${summary}). Go back to Terminal and press Enter.`
  }
  window.__tintScan = json
  return `tint scan ready (${summary}) but not copied. Type copy(__tintScan) here, press Enter, then go back to Terminal and press Enter.`
})()
