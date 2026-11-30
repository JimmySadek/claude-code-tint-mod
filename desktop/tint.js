// window-tint for the Claude desktop app: colors the windows you work in.
//
// How to use: type /mod_tint css in Claude Code (it copies this script), open the desktop app's
// DevTools with ⌥⌘I, choose Console, paste, press Enter. Better: save it once as a DevTools
// snippet (Sources → Snippets) and after each app start run it there: right-click it, Run.
// Running it again is safe: it repaints from scratch, so the colors stay on. Reloading the app removes it.
//
// What it does (display only; it sends nothing and changes no file; it keeps only its open
// windows' numbers in the app's local storage, see NUMBERS):
//   - the window you are in (your last click or keyboard there, see FOCUS): a ring just outside its edge with a soft glow, a tint of
//     its color on the conversation, and a colored text input;
//   - other open windows: a lighter tint and a thin ring in their own color;
//   - the tint keeps the app's own lightness, so the app's text reads on it as before (see WASH);
//   - the bottom area of each window (git bar, toolbar) keeps the app's own colors;
//   - sidebar: stays neutral; repo names are colored, with the repo's emoji in front;
//     a thread's title takes a soft shade of its folder's color, and a thread from another
//     folder than its heading's gets that folder's emoji in front (see FOLDERS); the thread of
//     the focused window keeps the app's text and gets its color as a fill instead of the grey;
//     other open threads get a thin bar, and hovering a thread tints it in its repo's color;
//   - the loading dots and Claude's mark in each window take that window's color;
//   - windows of one repo get shades by their number: 1 is the repo's own color, 2 to 10 each a
//     step away in lightness, hue and chroma (see SHADES), the 11th wraps to the first;
//   - light and dark mode.
//
// A window's color: the live label tint draws above the prompt while colors chosen after the
// snippet was saved are waiting (see LIVE), else REPOS (filled from ~/.claude/window-tint/repos.json
// when the snippet was saved), else the emoji its thread's title starts with, measured by drawing
// it on a canvas. So a new repo needs no new copy of this script, and a saved DevTools snippet
// keeps working.
//
// What it needs from the app's page (first measured on Claude desktop 2.26454 with
// desktop/scan.js; the live labels follow 2.42304, mods drawn in open shadow roots on
// [data-plugin-drawn]; the colors and the text input follow 6.28899):
//   window = .epitaxy-chat-panel, its session = [data-session-id] inside it;
//   sidebar row = [data-row-key="code:<session id>"], its title = [data-row-label], its highlight
//     = the row's .group box (a thread nested under another: its label's nearest rounded box);
//   message box = [data-cds="ChatComposer"], its text input = the nearest rounded, drawn box
//     around the place you type (found by its look, not by a class name);
//   loading dots = [data-cds="WorkingMark"] (drawn in a fixed orange: recolored by a CSS filter),
//   Claude's mark = svg[data-cds="Spark"] (fill);
//   colors = the app's --cds-surface-* and --cds-text-* variables, read from the page on every
//     repaint (none of the app's colors is written in this script).
// An app update can change any of these without a word. So the script checks them on every
// repaint (see HEALTH): a part whose check fails is not drawn at all, the app keeps its own look
// there, and one plain line on the page says so. Then run desktop/scan.js and compare; the page
// checks in tests/page/ run this script on mock pages (node tests/page/run.mjs).
(() => {
  // Already on (an earlier run in this page): start over, so a second Run never leaves it off.
  if (window.__windowTint) window.__windowTint.off()

  const REPOS = /*REPOS*/{}/*REPOS*/   // name as the app shows it (repo or folder) -> [color, emoji]
  const ROOMS = /*ROOMS*/{}/*ROOMS*/   // the app's session id -> the repo it runs in (see FOLDERS)
  // FOLDERS: a sidebar thread's look comes from the folder it runs in, never from its title's
  // words. A thread under its own folder's heading takes a soft shade of that repo's color and no
  // emoji (the heading shows it once). A thread from another folder (a work room nested under the
  // session that started it) takes that folder's soft color and its emoji in front, drawn by this
  // script, not written in the title. The sidebar gives a nested thread only its parent's heading,
  // so the mod notes each desktop session's folder by the app's own session id (ROOMS, saved with
  // this script, and the live labels' "rooms" for sessions started since). A session the mod has
  // not noted (no mod in it, or the app stopped naming the id) has its folder known while its
  // window is open (the window's label or header chip); until then it is taken for its heading's
  // folder (the page cannot tell a nested row from a top-level one).
  // Live labels: while colors chosen after this script was saved wait to be saved into it, tint
  // draws a 1-pixel picture in the band above each window's prompt, labelled
  // 'tint-colors {"repos": {name: [color, emoji]}, "rooms": {id: repo}, "fresh": {id: repo}, "window": [repo, number], "at": ms, "band": "colors"}':
  // every repo's chosen look, so such a color shows on the next repaint, the folders of sessions
  // this script was saved without (see FOLDERS), and the window's own repo
  // (its number is the mod's, so the windows' own agreement in NUMBERS is used instead: a window
  // without a label could take the same one). "at" is when that window's copy of the mod last read
  // a change in the colors, so where labels disagree (another window not caught up yet) the newest
  // wins. "band": "colors" says the band only offers to save those colors: they already show here,
  // so the band is hidden (see BANDS), unless a work room from another folder is among the rooms
  // to save and not put off with Later ("fresh": {id: repo}): then it stays, so its emoji and color
  // are saved for after the next app start. (tint 1.7.0 labels held the repos map alone; up to 1.9.1 the
  // picture sat in the footer, where Claude desktop 2.42304 keeps only text and buttons.)
  // The page draws each mod's tree inside an open shadow root on a [data-plugin-drawn] box, so the
  // labels are looked for there too. Nothing is remembered: with no label (nothing left to save, or
  // a question card in the band for a while) REPOS stands in.
  const LIVE = 'tint-colors '
  const LIVE_SEL = `[alt^="${LIVE}"], [aria-label^="${LIVE}"]`
  const HOSTS = '[data-plugin-drawn]'
  const labelOf = el => {
    try { return JSON.parse((el.getAttribute('alt') || el.getAttribute('aria-label')).slice(LIVE.length)) } catch { return null }
  }
  const carriers = root => [
    ...root.querySelectorAll(LIVE_SEL),
    ...[...root.querySelectorAll(HOSTS)].flatMap(host => (host.shadowRoot ? [...host.shadowRoot.querySelectorAll(LIVE_SEL)] : [])),
  ]
  const ownOf = panel => {
    const label = labelOf(carriers(panel)[0] ?? document.createElement('i'))
    return Array.isArray(label?.window) ? label.window : null
  }
  // BANDS: a band holding only the colors offer, read by this script, is hidden: the app's box
  // around the drawing site (its card). The window gets a mark and a style rule hides its band's
  // box, so a box the app replaces (it does, many times a second) is hidden too, with no repaint.
  // A band outside any window gets its box hidden directly.
  const bandOwner = el => {
    const site = el.getRootNode()?.host?.closest('[data-engine-site="AbovePrompt"]')
    return site?.closest('.epitaxy-chat-panel') ?? site?.parentElement ?? null
  }
  // What the labels on the page say now: their text (to compare), every repo's look (where labels
  // disagree, the newest "at" wins) and the bands to hide. A repaint uses the last confirmed state
  // (see lookAtLabels), never a reading taken while the app is between two boxes.
  // A band box the app has just put in and not filled yet (no shadow root, or an empty one; a
  // filled one always holds the app's <style>) makes a reading "between": it is not counted. A box
  // still empty after BETWEEN_MS is simply empty (a band never drawn), so it never blocks readings.
  const BETWEEN_MS = 1000
  const emptySince = new WeakMap()
  const isBetween = () => {
    const now = Date.now()
    return [...document.querySelectorAll(`[data-engine-site="AbovePrompt"] ${HOSTS}`)].some(host => {
      if (host.shadowRoot && host.shadowRoot.childElementCount > 0) { emptySince.delete(host); return false }
      if (!emptySince.has(host)) emptySince.set(host, now)
      return now - emptySince.get(host) < BETWEEN_MS
    })
  }
  const readLabels = () => {
    const found = carriers(document).map(el => ({ el, label: labelOf(el) })).filter(each => each.label)
    const text = found.map(({ el }) => el.getAttribute('alt') || el.getAttribute('aria-label')).sort().join('\n')
    const labels = found.map(each => each.label).sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0))   // oldest first
    const quiet = new Set(found.filter(each => each.label.band === 'colors').map(each => bandOwner(each.el)).filter(Boolean))
    const part = (label, key) => (label[key] && typeof label[key] === 'object' ? label[key] : {})
    const rooms = Object.assign({}, ...labels.map(label => part(label, 'rooms')))
    const fresh = Object.assign({}, ...labels.map(label => part(label, 'fresh')))
    return { text, repos: Object.assign({}, ...labels.map(label => label.repos ?? label)), rooms, fresh, quiet, isBetween: isBetween() }
  }
  const EMOJI = '\\p{Extended_Pictographic}\\uFE0F?(?:\\u200D\\p{Extended_Pictographic}\\uFE0F?)*'
  const LEAD = new RegExp(`^${EMOJI}`, 'u')                                               // a leading emoji
  // A title's mark: "🧪 BAM · Topic", or the form before tint 1.9.0 with a number, "🧪3️⃣ Topic"
  // (that number was frozen when the window started, so it is never read as the window's).
  const TITLE = new RegExp(`^(${EMOJI})(?:([0-9])\\uFE0F?\\u20E3|([1-9][0-9]))?\\s`, 'u')
  const FOCUSED = 1, OTHER = 0.55               // how much tint a window gets
  const GAP = 8                                 // px between a window's edge and its ring

  // Colors.
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
  const hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
  const blend = (a, b, t) => { const B = rgb(b); return hex(rgb(a).map((v, i) => v + (B[i] - v) * t)) }   // t: 0 = a, 1 = b
  // The app's own colors, read from the page on every repaint and never written here: Claude
  // desktop 2.x was a warm grey (#1F1E1D), 6.x is near black (#0B0B0B), and the next one may be
  // anything. Each of the app's color variables is read where it counts (the page for the
  // sidebar, the box around a window for that window: the app can give a variable another value
  // there). A hidden probe outside every window takes the value as its background, and a 1-pixel
  // canvas turns what the page answers (rgb, oklch, color-mix...) into #RRGGBB. A variable the
  // app does not have there: null. A surface must be solid (a see-through one: null). A text
  // color may be see-through: Claude desktop 6.x writes in white at 93%, 57% and 40%, so a text
  // color is kept with its alpha and laid over the background it is checked against (see ink).
  const probe = Object.assign(document.createElement('i'), { id: 'window-tint-probe', hidden: true })
  document.body.append(probe)
  const dab = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  const paintCache = new Map()
  const paintOf = css => {   // any CSS color -> [#RRGGBB, alpha 0..1]; [null, 0] for none or too faint to read
    if (paintCache.has(css)) return paintCache.get(css)
    let out = [null, 0]
    try {
      dab.clearRect(0, 0, 1, 1)
      dab.fillStyle = '#010203'
      dab.fillStyle = css
      if (dab.fillStyle !== '#010203' || /^\s*#010203\s*$/i.test(css)) {
        dab.fillRect(0, 0, 1, 1)
        const [r, g, b, a] = dab.getImageData(0, 0, 1, 1).data
        // The canvas keeps colors times their alpha, so a faint one reads back roughly: under
        // 10% the color is not trusted, only its alpha.
        out = [a >= 26 ? '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase() : null, a / 255]
      }
    } catch { out = [null, 0] }
    paintCache.set(css, out)
    return out
  }
  const solid = css => { const [color, alpha] = paintOf(css); return alpha === 1 ? color : null }   // #RRGGBB of a fully opaque color, else null
  // CDS: the design system's surfaces, which the app sets anew on boxes inside a window, so a
  // tinted window overrides them on every box in it (see the style sheet). OWN: the conversation's
  // own background, set once around the windows and passed down: overridden on the window alone,
  // so a box inside that sets its own (from the CDS ones) keeps doing so. Each: the variable this
  // script sets, then the app's variables its own value is read from (the first one it has).
  // Claude desktop 2.x: --epitaxy-transcript-surface. 6.x paints a window from the tile around
  // it (see boxOf), in --tile-shell-ground, which the app writes on the tile itself as
  // var(--tile-page-ground, var(--df-bg-page, ...)): --tile-page-ground is the app's own way in,
  // so the app's line on the tile is never overwritten.
  const POPOVER = '--cds-surface-popover'   // 6.x: the rounded box you type in (and menus opened inside a window)
  const CDS = ['--cds-surface-0', '--cds-surface-1', '--cds-surface-2', '--cds-surface-3', '--cds-page-bg', '--cds-surface-panel', POPOVER]
  const OWN = [['--epitaxy-transcript-surface', ['--epitaxy-transcript-surface']], ['--tile-page-ground', ['--tile-page-ground', '--df-bg-page']]]
  const SURFACES = [...CDS, ...OWN.map(([name]) => name)]
  const TEXTS = ['--cds-text-primary', '--cds-text-secondary', '--cds-text-muted']
  // One value, as the page understands it. Kept for one repaint only: a value like
  // light-dark(...) answers differently after a change of mode.
  const hexCache = new Map()
  const paintOfValue = value => {   // [#RRGGBB, alpha] of a variable's value; [null, 0] for none
    if (!value) return [null, 0]
    if (hexCache.has(value)) return hexCache.get(value)
    probe.style.backgroundColor = ''
    probe.style.backgroundColor = value
    const out = probe.style.backgroundColor ? paintOf(getComputedStyle(probe).backgroundColor) : [null, 0]
    hexCache.set(value, out)
    return out
  }
  const hexOf = value => { const [color, alpha] = paintOfValue(value); return alpha === 1 ? color : null }
  // A text color: [#RRGGBB, alpha], or null when it cannot be read.
  const textOf = paint => (paint[0] ? paint : null)
  // What a text color looks like on a background: itself, or laid over it by its alpha.
  const ink = ([color, alpha], back) => (alpha === 1 ? color : blend(back, color, alpha))
  const surfacesAt = el => {
    const look = getComputedStyle(el)
    const read = name => hexOf(look.getPropertyValue(name).trim())
    return Object.fromEntries([...CDS.map(name => [name, read(name)]), ...OWN.map(([name, from]) => [name, from.map(read).find(Boolean) ?? null])])
  }
  const readApp = () => {
    hexCache.clear()
    const look = getComputedStyle(document.body)
    const surfaces = surfacesAt(document.body)
    const texts = TEXTS.map(name => textOf(paintOfValue(look.getPropertyValue(name).trim()))).filter(Boolean)
    // No text variable left: the color the page itself writes in.
    if (texts.length === 0) texts.push(...[textOf(paintOf(look.color))].filter(Boolean))
    return { surfaces, texts, ground: surfaces['--cds-surface-0'] ?? surfaces['--cds-page-bg'] }
  }
  let app = readApp()
  // Dark or light by what the page shows: the app's page color, not an attribute's spelling
  // (data-mode is "dark", "light" or "system" by app version).
  const isDark = () => (app.ground ? luminance(app.ground) < 0.18 : document.documentElement.getAttribute('data-mode') === 'dark')
  // Window shades: window 1 is the repo's own color; windows 2 to 10 move it in OKLCH (perceived
  // lightness, chroma, hue) by one step each, so they look different from each other in light
  // and dark mode, also for very light or dark colors; the 11th wraps to the first. A step:
  // [lightness move as a share of the room left (-1 darker .. 1 lighter), hue turn in degrees,
  // chroma factor]. Lightness stays between SHADE_FLOOR and SHADE_CEIL, so no shade disappears on
  // a white or a dark background; a color lighter or darker than SHADE_ANCHOR steps from its
  // nearest end, so its shades stay apart too.
  // The steps go farthest first: each next window takes the shade whose smallest difference to
  // the windows before it is largest, worst case over 16 saved repo colors, so 2, 3 or 4 open
  // windows of a repo get the most different shades. Same table in hooks/register.tsx.
  const SHADES = [[1, -35, 0.73], [-1, -35, 0.85], [0.46, 35, 0.55], [0.16, -32, 1.35], [0.19, 35, 1.34], [-1, 21, 1.35], [0.8, 9, 1.3], [-0.18, -35, 1.35], [-0.21, 35, 1.3]]
  const SHADE_SPAN = 0.394, SHADE_FLOOR = 0.38, SHADE_CEIL = 0.88, SHADE_ANCHOR = [0.45, 0.81]
  const toLinear = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  const toByte = v => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)
  const oklch = hex => {
    const [r, g, b] = [1, 3, 5].map(i => toLinear(parseInt(hex.slice(i, i + 2), 16)))
    const [l, m, s] = [
      0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
      0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
      0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
    ].map(Math.cbrt)
    const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s
    const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    return [L, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360]
  }
  const fromOklch = (L, C, H) => {   // chroma lowered until the color fits sRGB
    for (let i = 0; i <= 60; i++, C *= 0.95) {
      const A = i === 60 ? 0 : C * Math.cos(H * Math.PI / 180), B = i === 60 ? 0 : C * Math.sin(H * Math.PI / 180)
      const [l, m, s] = [L + 0.3963377774 * A + 0.2158037573 * B, L - 0.1055613458 * A - 0.0638541728 * B, L - 0.0894841775 * A - 1.2914855480 * B].map(v => v ** 3)
      const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s]
      if (i === 60 || lin.every(v => v >= -1e-4 && v <= 1 + 1e-4)) {
        return '#' + lin.map(v => Math.round(toByte(Math.min(1, Math.max(0, v)))).toString(16).padStart(2, '0')).join('').toUpperCase()
      }
    }
  }
  const windowShade = (hex, n) => {
    const step = SHADES[(((n - 1) % 10) + 10) % 10 - 1]
    if (!step) return hex   // window 1: the repo's own color, as given
    const [dl, dh, dc] = step
    const [L0, C, H] = oklch(hex)
    // Very light or dark colors step from the nearest lightness with room on both sides.
    const L = Math.min(Math.max(L0, SHADE_ANCHOR[0]), SHADE_ANCHOR[1])
    const L2 = L + dl * Math.min(SHADE_SPAN, dl > 0 ? SHADE_CEIL - L : L - SHADE_FLOOR)
    return fromOklch(Math.min(Math.max(L2, SHADE_FLOOR), SHADE_CEIL), (dh ? Math.max(C, 0.06) : C) * dc, (H + dh + 360) % 360)
  }
  // A window's ring, outline and sidebar bar take its shade; so does its background tint.
  const accent = ({ color, n }) => windowShade(color, n)
  // WASH: a window's tint of one of the app's surfaces. The surface keeps (nearly) its own
  // lightness and takes the shade's hue: color, not brightness, says whose window it is, so the
  // app's text reads on it as it did. A grey repo color gives a grey window. The step in
  // lightness (lighter in dark mode, darker in light) is taken back until every text color of
  // the app that reads at 4.5 (WCAG AA) or more on the app's surface still does. A text the app
  // itself shows fainter than that (Claude desktop 6.x writes its faint labels in see-through
  // white, 3.8 on its own dark page) cannot keep its number on any colored surface, whatever
  // the lightness: it may lose FAINT_LOSS of it, a difference you do not see. Asking it to lose
  // nothing left every light repo color without a tint.
  const WASH = { dark: { step: 0.045, chroma: 0.055 }, light: { step: -0.03, chroma: 0.032 } }
  const TEXT_CONTRAST = 4.5
  const FAINT_LOSS = 0.06
  const washCache = new Map()
  const wash = ({ color, n }, weight, ground = app.ground) => {
    const shade = windowShade(color, n), mode = isDark() ? 'dark' : 'light'
    const key = `${ground} ${shade} ${weight} ${app.texts.join()}`
    if (washCache.has(key)) return washCache.get(key)
    const [L0] = oklch(ground), [, C, H] = oklch(shade), { step, chroma } = WASH[mode]
    const share = Math.min(1, C / 0.08)
    const keeps = out => app.texts.every(text => {
      const had = contrast(ink(text, ground), ground)
      return contrast(ink(text, out), out) >= (had >= TEXT_CONTRAST ? TEXT_CONTRAST : had * (1 - FAINT_LOSS))
    })
    let out = ground
    for (let i = 0, L = L0 + step * weight; i < 40; i++, L -= Math.sign(step) * 0.004) {
      out = fromOklch(Math.min(1, Math.max(0, L)), chroma * share * weight, H)
      if (keeps(out)) break
      out = ground   // no lightness works (never seen): the app's own surface
    }
    washCache.set(key, out)
    return out
  }
  // FILL: a shade laid over a ground at a strength, for small things with the app's main text on
  // them (the focused thread's box, a hovered thread). Taken back until that text reads at 4.5.
  // A fill under text: the shade laid over the ground, as much of it as leaves each of the texts
  // readable (4.5; a text the app itself shows fainter than that on the ground may lose
  // FAINT_LOSS of what it has, as on a tinted window, see WASH).
  const fill = (shade, amount, ground = app.ground, texts = [app.texts[0]]) => {
    const needs = texts.filter(Boolean).map(text => { const had = contrast(ink(text, ground), ground); return [text, had >= TEXT_CONTRAST ? TEXT_CONTRAST : had * (1 - FAINT_LOSS)] })
    for (let t = Math.min(0.6, amount * (isDark() ? 1.6 : 1)); t > 0.02; t -= 0.03) {
      const out = blend(ground, shade, t)
      if (needs.every(([text, least]) => contrast(ink(text, out), out) >= least)) return out
    }
    return ground
  }
  // The ring must be seen on what it lies on: a dark repo color on a dark page gave a ring you
  // could not find. Its color is moved away from that background in lightness only (it stays
  // that color) until it has RING_CONTRAST against it: 3 for the window you are in (WCAG's
  // number for the edge of a control), less for the others, which stay quiet.
  const RING_CONTRAST = { focused: 3, other: 2 }
  const seenOn = (color, back, least) => {
    const [L0, C, H] = oklch(color), step = isDark() ? 0.02 : -0.02
    let out = color
    for (let L = L0 + step; contrast(out, back) < least && L >= 0 && L <= 1; L += step) out = fromOklch(L, C, H)
    return out
  }
  const readable = color => (isDark() ? blend(color, '#FFFFFF', 0.3) : color)
  const hsl = hex => {   // [hue 0-360, saturation 0-1, lightness 0-1]
    const [r, g, b] = rgb(hex).map(v => v / 255)
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min
    if (!d) return [0, 0, l]
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    return [(h * 60 + 360) % 360, d / (1 - Math.abs(2 * l - 1)), l]
  }
  const CLAY = hsl('#D97757')   // Claude's orange, the color the loading dots are drawn in
  const dotFilter = target => {
    const [h, s, l] = hsl(target)
    const turn = Math.round((h - CLAY[0] + 360) % 360)
    const sat = Math.min(3, Math.max(0, s / CLAY[1])).toFixed(2)
    const bright = Math.min(1.8, Math.max(0.4, l / CLAY[2])).toFixed(2)
    return `hue-rotate(${turn}deg) saturate(${sat}) brightness(${bright})`
  }
  // An emoji's main color, measured the way the mod does (helpers/emoji-color.swift): draw it,
  // keep the visible, colored, not-too-dark pixels, group them into 12 hues, average the biggest.
  const emojiCache = new Map()
  const emojiColor = emoji => {
    if (!emoji) return null
    if (emojiCache.has(emoji)) return emojiCache.get(emoji)
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d', { willReadFrequently: true })
    let px = null
    try {
      g.font = '52px "Apple Color Emoji", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(emoji, 32, 35)
      px = g.getImageData(0, 0, 64, 64).data
    } catch { px = null }
    const count = new Array(12).fill(0), sums = count.map(() => [0, 0, 0])
    for (let i = 0; px && i < px.length; i += 4) {
      const [R, G, B, A] = [px[i], px[i + 1], px[i + 2], px[i + 3]]
      const max = Math.max(R, G, B), min = Math.min(R, G, B)
      if (A < 128 || max < 51 || (max - min) / max < 0.25) continue   // see-through, too dark, grey
      const k = Math.min(11, Math.floor(hsl(hex([R, G, B]))[0] / 30))
      count[k]++; sums[k][0] += R; sums[k][1] += G; sums[k][2] += B
    }
    const best = count.indexOf(Math.max(...count))
    const out = count[best] < 20 ? null : hex(sums[best].map(v => v / count[best]))
    emojiCache.set(emoji, out)
    return out
  }
  // A grey or black-and-white emoji (⚽, 🗂️) has no color of its own: one is made from the
  // emoji itself, so it is the same color every time.
  const madeColor = emoji => {
    let h = 0
    for (const ch of emoji) h = (h * 31 + ch.codePointAt(0)) >>> 0
    const hue = h % 360, s = 0.62, l = 0.48
    const f = n => { const k = (n + hue / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) }
    return hex([f(0), f(8), f(4)])
  }
  const colorOf = emoji => (emoji ? emojiColor(emoji) ?? madeColor(emoji) : null)
  // A thread title's soft shade of a color: less chroma, at a lightness that reads on the
  // sidebar in this mode. It is moved further from the background until its contrast is at
  // least 4.5 (WCAG AA for text) against each of the app's sidebar and hover backgrounds.
  const SOFT_L = { light: 0.5, dark: 0.8 }, SOFT_C = 0.7, SOFT_MOST_C = 0.13, SOFT_CONTRAST = 4.5
  // What a thread's title can sit on: the app's own surfaces (read from the page, see readApp),
  // and one a step toward the text color, for the app's hover and selected fills.
  const backs = () => {
    const own = [...new Set(Object.entries(app.surfaces).filter(([name, color]) => color && name !== POPOVER).map(([, color]) => color))]
    return app.texts[0] && app.ground ? [...own, blend(app.ground, ink(app.texts[0], app.ground), 0.14)] : own
  }
  const luminance = color => { const [r, g, b] = rgb(color).map(toLinear); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
  // hover: the row's own hover tint, checked too (a very pale or bright repo color gives one
  // outside BACKS).
  const softCache = new Map()
  const softText = (color, hover) => {
    const mode = isDark() ? 'dark' : 'light'
    const under = hover ? [...backs(), hover] : backs()
    const key = `${color} ${under.join()}`
    if (softCache.has(key)) return softCache.get(key)
    const [, C, H] = oklch(color)
    let L = SOFT_L[mode], out = color
    for (let i = 0; i < 50 && L >= 0 && L <= 1; i++, L += mode === 'dark' ? 0.01 : -0.01) {
      out = fromOklch(L, Math.min(C * SOFT_C, SOFT_MOST_C), H)
      if (under.every(back => contrast(out, back) >= SOFT_CONTRAST)) break
    }
    softCache.set(key, out)
    return out
  }
  // A repo's name in its own color, where that reads: on a background it does not reach 4.5
  // against (a navy name in dark mode, a pale yellow one in light), it is moved away from the
  // background in lightness only, so it stays that color.
  const nameCache = new Map()
  const nameText = color => {
    const under = backs(), key = `${color} ${under.join()}`
    if (nameCache.has(key)) return nameCache.get(key)
    const reads = out => under.every(back => contrast(out, back) >= SOFT_CONTRAST)
    const [L0, C, H] = oklch(readable(color)), step = isDark() ? 0.01 : -0.01
    let out = readable(color)
    for (let L = L0 + step; !reads(out) && L >= 0 && L <= 1; L += step) out = fromOklch(L, C, H)
    nameCache.set(key, out)
    return out
  }

  // Finding things.
  const bare = text => text.replace(new RegExp(`^(?:${EMOJI}|\\s)+`, 'u'), '').trim()
  const leaves = root => [...root.querySelectorAll('span, div, p, a, button, h1, h2, h3')].filter(el => el.childElementCount === 0)
  const skip = el => !!el?.closest('.cm-editor, .prose, pre, code')   // never touch what Claude or you wrote
  const visible = el => el.getClientRects().length > 0
  const rowOf = sid => document.querySelector(`[data-row-key="code:${CSS.escape(sid)}"]`)
  // A thread's visible box: the app's rounded pill (.group). A thread nested under another has
  // none, so the label's nearest rounded box stands in, and only then the whole row.
  const pillOf = row => {
    const group = row.querySelector('.group')
    if (group) return group
    for (let el = row.querySelector('[data-row-label]')?.parentElement; el && el !== row; el = el.parentElement) {
      if (parseFloat(getComputedStyle(el).borderTopLeftRadius) > 0) return el
    }
    return row
  }

  const titleOf = sid => rowOf(sid)?.querySelector('[data-row-label]')?.textContent.trim() ?? ''

  // Which repo each sidebar thread is under. Each repo heading is a row keyed
  // "label:project-<folder path>", in the same section box (class group/section) as that repo's
  // threads; a thread belongs to the last heading above it. A heading counts only when its name
  // is the end of its folder path, ignoring case, spaces, "-" and "_" (the app shows
  // BAM-Knowledge for a BAM_Knowledge folder), so never "No folder".
  // Colors are never learned from the sidebar: a title's emoji may be a role (💬 a side chat,
  // 🔧 a helper) or another project's, not the repo's. The live labels say each repo's look.
  const SQUARES = new Set(['🟥', '🟧', '🟨', '🟩', '🟦', '🟪', '🟫', '⬛', '⬜', '🩷'])
  const ROLES = new Set(['💬', '🔧'])
  // A thread title's own color. A color square is not a choice and a role mark is no repo's,
  // so they give none: "🟪 title" in a folder without a repo stays uncolored instead of purple.
  const titleColor = emoji => (emoji && !SQUARES.has(emoji) && !ROLES.has(emoji) ? colorOf(emoji) : null)
  const plain = text => bare(text.replace(/[\p{Co}\p{Cf}]/gu, ''))   // icon glyphs and invisible marks out
  // Two names of one look (a repo and a folder name it is known by, or two repos one emoji and
  // color make one to the eye): a thread of one under the other's heading is no other folder's.
  const isSameLook = (a, b) => a === b || (!!known[a] && !!known[b] && known[a][0] === known[b][0] && known[a][1] === known[b][1])
  const isRoleTitle = title => ROLES.has(title.match(/^\p{Extended_Pictographic}/u)?.[0])
  const headingOf = row => {
    const section = row.closest('[class*="group/section"]')
    let name = null
    for (const el of section?.querySelectorAll('[data-row-key^="label:project-"]') ?? []) {
      if (!(el.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING)) continue
      const text = plain(el.textContent || ''), path = el.getAttribute('data-row-key').slice(14).replace(/[\\/]+$/, '')
      const loose = value => value.toLowerCase().replace(/[\s_-]+/g, '')
      name = text && loose(path.split(/[\\/]/).pop() ?? '') === loose(text) ? text : null
    }
    return name
  }
  const headings = () => {
    const bySid = new Map()
    for (const row of document.querySelectorAll('[data-row-key^="code:"]')) {
      const name = headingOf(row)
      if (name) bySid.set(row.getAttribute('data-row-key').slice(5), name)
    }
    return bySid
  }
  let known = REPOS, repoOfSid = new Map()
  // Every session's folder this script knows: ROOMS, and those the labels named since (a session
  // never changes folder, so one is kept after its label goes).
  const rooms = { ...ROOMS }
  const roomOf = sid => (typeof rooms[sid] === 'string' && known[rooms[sid]] ? rooms[sid] : null)

  // NUMBERS: windows of one repo take numbers (1, 2, 3...), so each gets its own shade. The
  // windows agree among themselves, the way the mod does: every app window
  // shares this local storage, where each keeps its own windows' numbers. A window keeps its
  // number while open and takes the lowest free one when it opens. A number not refreshed for
  // NUMBER_MS is free again (its window closed, or its app window no longer runs this script).
  const NUMBERS = 'window-tint:numbers'
  const NUMBER_MS = 30_000
  const numbersFor = groups => {   // session id -> its repo (or color) => session id -> number
    const now = Date.now()
    let saved = {}
    try { saved = JSON.parse(localStorage.getItem(NUMBERS)) ?? {} } catch { saved = {} }
    const all = Object.fromEntries(Object.entries(saved).filter(([, each]) => now - each.seen < NUMBER_MS))
    const out = new Map()
    for (const [sid, group] of groups) {
      const taken = new Set(Object.entries(all).filter(([other, each]) => other !== sid && each.group === group).map(([, each]) => each.n))
      let n = all[sid]?.group === group ? all[sid].n : 1
      while (taken.has(n)) n++
      all[sid] = { group, n, seen: now }
      out.set(sid, n)
    }
    try { localStorage.setItem(NUMBERS, JSON.stringify(all)) } catch {}
    return out
  }
  // Painting happens only on changes, so a clock keeps this page's numbers fresh, and repaints
  // when one moved (two app windows took the same number at once: the one that sees it moves).
  let shown = new Map(), numbered = new Map()
  const NUMBER_TICK = 10_000

  // Windows: each visible .epitaxy-chat-panel and the session it shows.
  const repoBySid = new Map()   // session id -> { repo, at }: the repo name found in its window, or null
  const MISS_MS = 10_000
  let retry = null
  // Session id -> the folder its window named (see FOLDERS). A session never changes folder, so
  // it is kept after the window closes, for as long as this script runs.
  const folderOfSid = new Map()
  const findWindows = () => {
    const found = []
    for (const panel of document.querySelectorAll('.epitaxy-chat-panel')) {
      if (!visible(panel) || panel.getBoundingClientRect().width < 100) continue
      const sid = panel.querySelector('[data-session-id]')?.getAttribute('data-session-id')
      if (!sid) continue
      const m = TITLE.exec(titleOf(sid))
      const own = ownOf(panel)   // the window's own label: no sidebar needed, and no scan
      let repo = own && known[own[0]] ? own[0] : null
      // The folder the window itself names (its label or header chip), never its sidebar heading,
      // which for a nested thread is its parent's (see FOLDERS).
      let folder = repo
      // Else the folder the mod noted for this session (see FOLDERS): no scan needed.
      if (!repo && roomOf(sid)) folder = repo = roomOf(sid)
      if (!repo) {
        // A saved repo name shown in the window (its header chip), looked for once per session.
        // A miss is kept for MISS_MS, so a window of an unknown repo is not scanned on every
        // repaint, and a chip that shows up late is still found.
        const found = repoBySid.get(sid)
        if (!found || (found.repo === null && Date.now() - found.at > MISS_MS)) {
          const repo = leaves(panel).filter(el => !skip(el)).map(el => bare(el.textContent || '')).find(t => REPOS[t]) ?? null
          repoBySid.set(sid, { repo, at: Date.now() })
          // A chip that shows up late causes no repaint of its own, so the next look is booked.
          if (repo === null) retry ??= setTimeout(() => { retry = null; soon() }, MISS_MS + 50)
        }
        const fromSidebar = repoOfSid.get(sid)
        folder = repoBySid.get(sid).repo
        repo = folder ?? (fromSidebar && known[fromSidebar] ? fromSidebar : null)
      }
      if (folder) folderOfSid.set(sid, folder)
      const color = (repo && known[repo][0]) || titleColor(m?.[1])
      if (color) found.push({ panel, color, sid, repo, group: repo ?? color })
    }
    // Always the windows' own agreement, never a label's number (see LIVE).
    shown = new Map(found.map(each => [each.sid, each.group]))
    numbered = numbersFor(shown)
    return new Map(found.map(({ panel, color, sid, repo }) => [panel, { color, n: numbered.get(sid) ?? 1, sid, repo }]))
  }
  const numberTick = () => {
    // A mod's drawing whose shadow root came after the last look: watched from now on.
    lookAtLabels()
    if (shown.size === 0) return
    const before = numbered
    numbered = numbersFor(shown)
    if ([...numbered].some(([sid, n]) => before.get(sid) !== n)) soon()
  }
  // The slot: the first box around a window that is larger than it (the app's tile frame).
  // The app leaves about 9px around a window on the left and top but only 1px on the right,
  // so the ring's right gap can be smaller. The script never changes a box's size: an earlier
  // width limit to even the gaps could go stale after a resize and keep a window narrow.
  const slotOf = panel => {
    const p = panel.getBoundingClientRect()
    const chain = [panel]
    for (let up = panel.parentElement; up && up !== document.body; up = up.parentElement) {
      if (getComputedStyle(up).display === 'contents') continue
      const r = up.getBoundingClientRect()
      if (r.width === 0) continue
      if (up.querySelectorAll('.epitaxy-chat-panel').length > 1) break
      const room = { t: p.top - r.top, l: p.left - r.left, r: r.right - p.right, b: r.bottom - p.bottom }
      if (Math.max(room.t, room.l, room.r, room.b) >= 3) return { host: up, room, chain, slot: r }
      chain.push(up)
    }
    return { host: panel, room: null, chain: [], slot: null }
  }
  // The box a window's tint goes on: the one that paints the window's background. In Claude
  // desktop 2.x that is the window itself. In 6.x everything in a window is see-through and
  // the tile around it paints the background, so a tint on the window alone changed nothing you
  // could see. Found by how it is drawn, not by a name: from the window outward, the first box
  // with a solid background, while the boxes are the window's own tile (about its size, at most
  // TILE_ROOM px larger on a side, not a window itself, and holding no other window). None (the
  // app shows a backdrop through its windows, or changed how it paints them): null, and no
  // window is tinted, as a tint would not show (see the tint check). untinted: what such a box showed before this script tinted it, so the look at
  // the drawn tint (isShown) knows the color that means "not tinted", whatever it is.
  const TILE_ROOM = 24
  const untinted = new WeakMap()
  const boxOf = panel => {
    const p = panel.getBoundingClientRect()
    for (let el = panel; el && el !== document.body; el = el.parentElement) {
      const look = getComputedStyle(el)
      if (look.display === 'contents') continue
      const r = el.getBoundingClientRect()
      if (r.width === 0) continue
      if (el !== panel && (el.matches('.epitaxy-chat-panel') || el.querySelectorAll('.epitaxy-chat-panel').length > 1 || Math.max(p.top - r.top, p.left - r.left, r.right - p.right, r.bottom - p.bottom) > TILE_ROOM)) break
      if (solid(look.backgroundColor)) return el
    }
    return null
  }
  // The bottom area: the full-width box around the message box (git bar, input, toolbar).
  const dockOf = panel => {
    const width = panel.getBoundingClientRect().width
    for (let el = panel.querySelector('.epitaxy-prompt'); el && el !== panel; el = el.parentElement) {
      if (el.getBoundingClientRect().width >= width - 2) return el
    }
    return null
  }
  // What the app itself shows behind the bottom area: the first solid background from it upward,
  // as the app has it. Read on a page this script may have tinted already, so a tinted surface is
  // turned back into the app's own (the tint of a surface is the same every time, see WASH).
  // Kept per bottom area, for a repaint where the window's shade has just changed. null: the
  // bottom area has its own background (it follows the app's variables), or none of the app's
  // surfaces is behind it: nothing is painted there.
  const behind = new WeakMap()
  const behindOf = (dock, info, surfaces) => {
    // A fill this script gave the bottom area at the last paint is not the app's: looked past.
    const isOurs = !!touched.get(dock)?.has('background-color')
    let el = isOurs ? dock.parentElement : dock, color = null
    for (; el && !color; el = color ? el : el.parentElement) color = solid(getComputedStyle(el).backgroundColor)
    if (el === dock && color) return null
    const own = Object.values(surfaces).filter(Boolean)
    // The app's own color as it is, else the one found before (two surfaces can share a tint),
    // else the surface whose tint this is.
    const found = own.find(each => each === color) ?? behind.get(dock) ?? own.find(each => [FOCUSED, OTHER].some(weight => wash(info, weight, each) === color))
    if (found) behind.set(dock, found)
    return found ?? null
  }
  // The text input's own box: the nearest box around the place you type that the app draws
  // rounded, with a fill, a border or a shadow. Found by how it is drawn, not by a class name:
  // Claude desktop 2.x named it .bg-surface-3, 6.x does not, and the outline then went on the
  // square box around the whole message box. null: this window has no message box.
  // undefined: it has one, but no such box in it (see HEALTH, "input").
  const TYPING = '[contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"], textarea, [role="textbox"]'
  const isDrawnBox = el => {
    const look = getComputedStyle(el)
    if (parseFloat(look.borderTopLeftRadius) < 4 || parseFloat(look.borderBottomRightRadius) < 4) return false
    return paintOf(look.backgroundColor)[1] > 0.02 || (parseFloat(look.borderTopWidth) > 0 && look.borderTopStyle !== 'none') || look.boxShadow !== 'none'
  }
  const inputOf = panel => {
    const composer = panel.querySelector('[data-cds="ChatComposer"]')
    if (!composer) return null
    for (let el = composer.querySelector(TYPING); el; el = el === composer ? null : el.parentElement) if (isDrawnBox(el)) return el
    return undefined
  }

  // Everything this script sets is recorded, so turning it off puts the page back.
  const style = Object.assign(document.createElement('style'), { id: 'window-tint' })
  document.head.append(style)
  // A tinted window takes each of the design system's surface variables from this script's own
  // (--wt-s0, --wt-s1... in the order of CDS), only those the app has now (see readApp). A
  // window without one of them (--wt-s… not set there) keeps the app's value for it.
  const sheet = names => `
    [data-wt-tint], [data-wt-tint] * {
      ${names.map(name => `${name}: var(--wt-s${CDS.indexOf(name)}) !important;`).join('\n      ')}
    }
    [data-wt-win], [data-wt-win] * { --cds-clay: var(--wt-accent) !important; }   /* Claude's orange: loading dots, its mark */
    [data-wt-win] [data-cds="WorkingMark"] { filter: var(--wt-dots) !important; }   /* drawn in a fixed orange: turned by a filter */
    [data-wt-win] [data-cds="WorkingMark"], [data-wt-win] [data-cds="WorkingMark"] * { --cds-clay: #D97757 !important; }   /* the filter starts from orange */
    [data-wt-win] svg[data-cds="Spark"] { fill: var(--wt-accent) !important; }
    #window-tint-notice {
      position: fixed; z-index: 2147483001; top: 56px; left: 50%; transform: translateX(-50%); -webkit-app-region: no-drag;
      display: flex; align-items: center; gap: 10px; box-sizing: border-box; max-width: min(760px, calc(100vw - 32px)); padding: 8px 8px 8px 14px;
      border-radius: 10px; border: 1px solid var(--cds-border-strong, GrayText); box-shadow: 0 6px 24px rgb(0 0 0 / 0.28);
      background: var(--cds-surface-3, Canvas); color: var(--cds-text-primary, CanvasText); font: 13px/1.4 system-ui, sans-serif;
    }
    #window-tint-notice[hidden] { display: none; }
    #window-tint-notice button { all: unset; cursor: pointer; padding: 2px 8px; font-size: 16px; line-height: 1; border-radius: 6px; }
    #window-tint-notice button:hover { background: var(--cds-fill-ghost-hover, rgb(128 128 128 / 0.2)); }
    #window-tint-notice button:focus-visible { outline: 2px solid currentColor; }
    [data-wt-icon]::before { content: attr(data-wt-icon) "\\00a0"; line-height: 1; }   /* an emoji's own line height would make the row taller */
    [data-wt-ring]::after {
      content: ""; position: absolute; pointer-events: none; z-index: 2147483000;
      top: var(--wt-t); left: var(--wt-l); right: var(--wt-r); bottom: var(--wt-b);
      border-radius: var(--wt-radius); border: var(--wt-ring-w) solid var(--wt-ring); box-shadow: 0 0 14px var(--wt-glow);
    }
    [data-wt-row] .group:hover { background-color: var(--wt-hover) !important; }
    [data-wt-row]:not(:has(.group)):hover { background-color: var(--wt-hover) !important; }   /* a nested thread: the row is its box */
    [data-wt-open] .group, [data-wt-open] [data-wt-pill], [data-wt-open][data-wt-pill] { background-color: transparent !important; }
    [data-wt-open] .group:hover, [data-wt-open] [data-wt-pill]:hover, [data-wt-open][data-wt-pill]:hover { background-color: var(--wt-hover) !important; }
    [data-wt-band] :has(> [data-engine-site="AbovePrompt"]) { display: none !important; }`
  let sheetNames = ''
  style.textContent = sheet([])
  const MARKS = ['data-wt-tint', 'data-wt-win', 'data-wt-icon', 'data-wt-row', 'data-wt-open', 'data-wt-ring', 'data-wt-band', 'data-wt-pill']
  const RING_PROPS = ['position', '--wt-t', '--wt-l', '--wt-r', '--wt-b', '--wt-radius', '--wt-ring-w', '--wt-ring', '--wt-glow']
  const touched = new Map()   // element -> CSS properties set inline
  // What the app itself had inline for a property this script sets there: given back when the
  // script lets go of it, so turning the tint off never takes a line of the app's away.
  const prior = new WeakMap()   // element -> property -> [value, priority]
  const propsOf = el => { if (!touched.has(el)) touched.set(el, new Set()); return touched.get(el) }
  const set = (el, prop, value) => {
    if (!propsOf(el).has(prop) && el.style.getPropertyValue(prop)) {
      if (!prior.has(el)) prior.set(el, new Map())
      prior.get(el).set(prop, [el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)])
    }
    el.style.setProperty(prop, value, 'important')
    propsOf(el).add(prop)
  }
  const restore = (el, prop) => {
    const had = prior.get(el)?.get(prop)
    if (!had) return el.style.removeProperty(prop)
    el.style.setProperty(prop, ...had)
    prior.get(el).delete(prop)
  }
  const unset = (el, prop) => { restore(el, prop); touched.get(el)?.delete(prop) }
  const clear = el => {
    for (const prop of touched.get(el) ?? []) restore(el, prop)
    for (const mark of MARKS) el.removeAttribute(mark)
    touched.delete(el)
  }
  // Each of a window's surfaces (see surfacesAt) in its tint (info), or as the app has it (info
  // null): the CDS ones through --wt-s…, the OWN ones set directly.
  const SURFACE_VARS = SURFACES.map((name, i) => (i < CDS.length ? `--wt-s${i}` : name))
  let tinted = new Set()   // the boxes given surfaces by this paint
  const tint = (el, surfaces, info, weight) => {
    tinted.add(el)
    SURFACES.forEach((name, i) => {
      const own = surfaces[name]
      if (own) set(el, SURFACE_VARS[i], info ? wash(info, weight, own) : own)
      else if (touched.get(el)?.has(SURFACE_VARS[i])) unset(el, SURFACE_VARS[i])
    })
  }
  const untint = el => {
    el.removeAttribute('data-wt-tint')
    for (const name of SURFACE_VARS) if (touched.get(el)?.has(name)) unset(el, name)
  }

  // HEALTH: the layout check. This script paints by the layout of the app's page, and an app
  // update can change that layout without a word (2.x to 6.x did: the tint stayed on the top
  // bar only, and the input's outline went on a square box around it). So each part is checked
  // on every repaint, the first one included:
  //   script   the repaint itself runs to its end (else nothing at all is drawn, see safePaint);
  //   colors   the app's own page and text colors can be read (else nothing at all is drawn);
  //   windows  where the page shows sessions, it has the window boxes this script knows;
  //   tint     a tinted window shows its tint in the middle of its conversation, looked at
  //            after it is drawn (see isShown);
  //   input    a message box has a rounded box around the place you type (see inputOf);
  //   sidebar  the sidebar's thread rows are named by their session and have a title box.
  // A part whose check fails is not drawn in that repaint, so nothing is half-drawn: there the
  // app keeps its own look. When it has failed for CHECK_MS (the app may be between two layouts
  // for a moment), one plain line on the page says so (NOTICE), and so does the Run's answer.
  // The part comes back by itself when its check passes again.
  const CHECK_MS = 3000
  const PARTS = { script: 'every color', colors: 'every color', windows: 'the window colors', tint: 'the window tint', input: 'the colored text box', sidebar: 'the sidebar colors' }
  const health = new Map()   // part -> { since, why }: the parts whose check fails now
  let checkTimer = null
  const pass = part => { health.delete(part); return true }
  const fail = (part, why) => {
    const since = health.get(part)?.since ?? Date.now()
    health.set(part, { since, why })
    // The page may stay quiet: one more look when the line is due, and none after it.
    if (!checkTimer && !isOff && Date.now() - since < CHECK_MS) checkTimer = setTimeout(() => { checkTimer = null; soon() }, CHECK_MS + 100)
    return false
  }
  // NOTICE: the one line on the page while a part is off. Its × hides that line until what is
  // off changes.
  const notice = Object.assign(document.createElement('div'), { id: 'window-tint-notice', hidden: true })
  notice.setAttribute('role', 'status')
  const noticeLine = document.createElement('span')
  const noticeClose = Object.assign(document.createElement('button'), { type: 'button', textContent: '×', title: 'Hide' })
  noticeClose.setAttribute('aria-label', 'Hide this notice')
  notice.append(noticeLine, noticeClose)
  document.body.append(notice)
  let closedLine = null
  noticeClose.addEventListener('click', () => { closedLine = noticeLine.textContent; notice.hidden = true })
  const listed = words => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`)
  const offLine = parts => (parts.length === 0 ? ''
    : parts.includes('colors') || parts.includes('script') ? 'Tint is off: the Claude app changed its layout, so the app keeps its own look. Ask Claude to repair the tint.'
    : `Tint: the Claude app changed its layout, so ${listed(parts.map(part => PARTS[part]))} ${parts.length > 1 ? 'are' : 'is'} off for now. The rest works. Ask Claude to repair the tint.`)
  const say = () => {
    const now = Date.now()
    const line = offLine([...health].filter(([, each]) => now - each.since >= CHECK_MS).map(([part]) => part))
    if (noticeLine.textContent !== line) noticeLine.textContent = line
    if (line === '') closedLine = null
    const isHidden = line === '' || line === closedLine
    if (notice.hidden !== isHidden) notice.hidden = isHidden
  }
  // Is a window's tint on show? Looked at where you read: five points down the middle of the
  // window, above its bottom area. At each, the first box with a solid background, from the one
  // on top down through what it sits in. One of the app's own surface colors there, where this
  // window's tint should be, is a miss. true: on show. false: at least half the points miss.
  // null: cannot tell (fewer than two points lie in the window: something covers it).
  const isShown = (panel, washes, own, dock, through) => {
    const box = panel.getBoundingClientRect()
    const stop = dock ? Math.min(box.bottom, dock.getBoundingClientRect().top) : box.bottom
    let seen = 0, missed = 0
    for (const share of [0.2, 0.35, 0.5, 0.65, 0.8]) {
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + (stop - box.top) * share)
      if (!top || !panel.contains(top)) continue
      let color = null
      for (let el = top; el && !color; el = el.parentElement) color = solid(getComputedStyle(el).backgroundColor)
      seen++
      if (color && own.has(color) && !washes.has(color)) missed++
    }
    // Where the tint runs through the bottom area (a tile paints the window): a box around the
    // message box that is still in the app's color is a block in the tint, and a miss by itself.
    // The message box is not looked at: its color changes over a moment (a transition), so right
    // after a repaint it still reads as before.
    if (through) {
      for (let el = through; el && panel.contains(el); el = el.parentElement) {
        const color = solid(getComputedStyle(el).backgroundColor)
        if (color && own.has(color) && !washes.has(color)) return false
      }
    }
    return seen < 2 ? null : missed * 2 < seen
  }
  let focus = null, rows = 0, paints = 0, lastWindows = []
  let pills = new Set()   // the thread boxes given a fill or bar by the last paint
  const rowTexts = new Map()   // mode -> the app's own title colors seen in the sidebar (css -> [color, alpha])
  // FOCUS: the window you are in is your last choice. A click or the keyboard inside a window
  // chooses it; a click on a sidebar thread (one click or two) chooses the window that shows
  // that thread, once the app shows it. The keyboard focus alone missed both: a click on a
  // thread or on a window's conversation leaves it where it was, so an old window kept the
  // filled highlight. The session is kept too, so a window the app draws again still counts.
  // Focus coming back to the same box (the app window becomes active again) is no new choice,
  // and neither is a right click or the thread's own buttons (its ... menu).
  let chosen = null, lastFocus = null   // chosen: { panel, sid } or { sid }
  const choose = event => {
    const el = event.target instanceof Element ? event.target : null
    if (event.type === 'focusin') {
      if (el === lastFocus) return
      lastFocus = el
    } else if (event.button !== 0) return
    const panel = el?.closest('.epitaxy-chat-panel')
    const row = !panel && event.type === 'pointerdown' ? el?.closest('[data-row-key^="code:"]') : null
    const control = row && el.closest('button, [aria-haspopup]')
    const before = chosen
    if (panel) chosen = { panel, sid: panel.querySelector('[data-session-id]')?.getAttribute('data-session-id') }
    else if (row && !(control && row.contains(control) && !control.contains(row.querySelector('[data-row-label]')))) {
      chosen = { sid: row.getAttribute('data-row-key').slice(5) }
    }
    if (chosen?.panel !== before?.panel || chosen?.sid !== before?.sid) soon()
  }

  const paint = () => {
    paints++
    // The app's colors first (see readApp and HEALTH): without them nothing is drawn.
    app = readApp()
    if (!app.ground || app.texts.length === 0) {
      fail('colors', 'the app\'s page or text color cannot be read (--cds-surface-0, --cds-text-primary)')
      for (const el of [...touched.keys()]) clear(el)
      pills = new Set()
      lastWindows = []
      rows = 0
      painted = confirmed.text
      return say()
    }
    pass('colors')
    const names = CDS.filter(name => app.surfaces[name]).join()
    if (names !== sheetNames) style.textContent = sheet((sheetNames = names).split(',').filter(Boolean))
    // A fresh reading when it says what was confirmed (its boxes are the ones on the page now),
    // else the confirmed one: the app may be between two boxes this very moment.
    const reading = readLabels()
    const said = !reading.isBetween && reading.text === confirmed.text ? (confirmed = reading) : confirmed
    known = { ...REPOS, ...said.repos }
    Object.assign(rooms, said.rooms)
    repoOfSid = headings()
    // Sessions on the page but none of the window boxes this script knows: no window is drawn.
    const boxes = [...document.querySelectorAll('.epitaxy-chat-panel')].filter(visible)
    const isLost = boxes.length === 0 && [...document.querySelectorAll('[data-session-id]')].some(el => visible(el) && !el.closest('[data-row-key]'))
    if (isLost) fail('windows', 'sessions on the page, but no .epitaxy-chat-panel around them')
    else pass('windows')
    const windows = findWindows()
    const open = [...windows.keys()]
    // Your choice (see FOCUS), else the window chosen before while it is open, else the one
    // holding the keyboard (at the start, or once the chosen window closed), else the first.
    // Chosen but without a tint (no session or no color yet): no window is the focused one.
    const picked = chosen?.panel && windows.has(chosen.panel) ? chosen.panel
      : chosen?.sid ? open.find(p => windows.get(p).sid === chosen.sid) : undefined
    const isUntinted = !picked && !!chosen?.panel?.isConnected && visible(chosen.panel) && !windows.has(chosen.panel)
    const active = () => document.activeElement ? open.find(p => p.contains(document.activeElement)) : undefined
    focus = isUntinted ? null : picked ?? (windows.has(focus) ? focus : active() ?? open[0] ?? null)
    lastWindows = [...windows].map(([panel, { sid, repo, color, n }]) => ({ sid, repo, color, n, shade: windowShade(color, n), isFocused: panel === focus }))
    const seen = new Set()
    tinted = new Set()
    // This paint's ring hosts. After a resize or a window opening or closing, a window's slot
    // can be a different box: the old one must lose its ring even when it is still in use for
    // something else (else rings double up).
    const rings = new Set()
    // Layout first, then the writes: a read between writes makes the page lay itself out again.
    const layout = new Map()
    for (const panel of windows.keys()) {
      const slot = slotOf(panel)
      const dock = dockOf(panel)
      const box = boxOf(panel)
      if (box && !box.hasAttribute('data-wt-tint')) untinted.set(box, solid(getComputedStyle(box).backgroundColor))
      // The window's surfaces as the app has them: read on the box around it, outside its tint.
      const surfaces = surfacesAt((box ?? panel).parentElement ?? document.body)
      // The bottom area is kept in the app's own colors where the window paints itself (2.x).
      // Where a tile paints it (6.x), the tile's padding lies around the bottom area: a fill
      // there was a dark block that stopped short of the ring, so the tint runs through.
      const foot = box === panel ? dock : null
      // The ring goes around what is tinted: on the tile's own edge and with the tile's own
      // corners where a tile paints the window (6.x: square, a round ring left tinted corners
      // outside it), else in the slot's room around the window (2.x, see slotOf).
      if (box && box !== panel) Object.assign(slot, { host: box, room: { t: 0, l: 0, r: 0, b: 0 }, radius: getComputedStyle(box).borderTopLeftRadius })
      layout.set(panel, { ...slot, box, isStatic: getComputedStyle(slot.host).position === 'static', dock, foot, surfaces, under: foot ? behindOf(foot, windows.get(panel), surfaces) : null, input: inputOf(panel) })
    }
    // A message box with no box around the place you type: no input is colored (see inputOf).
    const isInputKnown = [...layout.values()].every(each => each.input !== undefined)
    if (isInputKnown) pass('input')
    else fail('input', 'a message box ([data-cds="ChatComposer"]) with no rounded box around its text')
    const washes = new Map()   // window -> the colors its tint gives the app's surfaces

    for (const [panel, info] of windows) {
      const { host, room, radius, box, isStatic, dock, foot, under, surfaces } = layout.get(panel)
      const input = isInputKnown ? layout.get(panel).input : null
      for (const el of [panel, box, host]) if (el) propsOf(el)   // known to off() before the first mark, even if this paint stops
      sizes?.observe(panel)
      const isFocused = panel === focus
      const weight = isFocused ? FOCUSED : OTHER
      panel.setAttribute('data-wt-win', '')
      if (box) {
        box.setAttribute('data-wt-tint', '')
        tint(box, surfaces, info, weight)
        seen.add(box)
      }
      washes.set(panel, new Set(Object.values(surfaces).filter(Boolean).map(own => wash(info, weight, own))))
      // Loading dots and Claude's mark: the repo's full color (no number shade), so they stand out.
      const dot = isDark() ? blend(info.color, '#FFFFFF', 0.15) : info.color
      set(panel, '--wt-accent', dot)
      // The loading dots ignore CSS colors (their orange is part of how they are drawn), so a
      // filter turns Claude's orange into this color: hue, then saturation and brightness.
      set(panel, '--wt-dots', dotFilter(dot))
      seen.add(panel)

      // The ring: a top layer (::after) on the slot, GAP px outside the window's edge.
      host.setAttribute('data-wt-ring', '')
      if (isStatic) set(host, 'position', 'relative')
      sizes?.observe(host)
      if (room) {
        for (const side of ['t', 'l', 'r', 'b']) set(host, `--wt-${side}`, `${Math.max(0, Math.round(room[side] - Math.min(GAP, room[side])))}px`)
        set(host, '--wt-radius', radius ?? '16px')
      } else {
        for (const side of ['t', 'l', 'r', 'b']) set(host, `--wt-${side}`, '0px')
        set(host, '--wt-radius', '12px')
      }
      set(host, '--wt-ring-w', isFocused ? '2.5px' : '1px')
      // What the ring lies on: the window's tint where it sits on the tinted tile, else the page.
      const ringBack = box && box === host ? wash(info, weight, surfaces['--tile-page-ground'] ?? app.ground) : app.ground
      const ring = isFocused ? seenOn(accent(info), ringBack, RING_CONTRAST.focused) : seenOn(blend(app.ground, accent(info), 0.5), ringBack, RING_CONTRAST.other)
      set(host, '--wt-ring', ring)
      set(host, '--wt-glow', isFocused ? `${ring}40` : 'transparent')
      rings.add(host)
      seen.add(host)

      // Bottom area, where the window paints itself (see foot): the app's colors; the text
      // input inside it keeps the window's tint.
      if (foot) {
        tint(foot, surfaces, null)
        if (under) set(foot, 'background-color', under)
        else if (touched.get(foot)?.has('background-color')) unset(foot, 'background-color')
        seen.add(foot)
      } else if (dock && touched.get(dock)?.has('background-color')) unset(dock, 'background-color')   // a fill from when the window painted itself
      if (input) {
        tint(input, surfaces, info, weight)
        set(input, 'outline', isFocused ? `1.5px solid ${ring}` : 'none')
        set(input, 'box-shadow', isFocused ? `0 0 0 4px ${ring}26` : 'none')
        seen.add(input)
      }
    }

    // A box that was a window's tint box and is not now (the app drew its tile anew, or moved
    // the background from the tile to the window or back) loses its tint, even when it is
    // still in use for something else (the ring).
    const tintBoxes = new Set([...layout.values()].map(each => each.box))
    for (const el of document.querySelectorAll('[data-wt-tint]')) {
      if (tintBoxes.has(el)) continue
      el.removeAttribute('data-wt-tint')
      if (!tinted.has(el)) untint(el)
    }

    // The tint, looked at now that it is drawn (see isShown): one window that does not show it
    // and no window keeps it. The ring, the input and the sidebar still say whose window it is.
    const appColors = panel => new Set([...Object.values(app.surfaces), ...Object.values(layout.get(panel).surfaces), untinted.get(layout.get(panel).box)].filter(Boolean))
    const unpainted = [...windows.keys()].filter(panel => !layout.get(panel).box)
    const misses = unpainted.length ? unpainted : [...windows.keys()].filter(panel => { const { box, dock, input } = layout.get(panel); return isShown(panel, washes.get(panel), appColors(panel), dock, box !== panel ? input?.parentElement ?? dock : null) === false })
    if (misses.length === 0) pass('tint')
    else {
      fail('tint', unpainted.length ? 'no box paints a window\'s background, so a tint would not show (the app shows a backdrop there, or changed its layout)' : 'a tinted window still shows the app\'s own surface color in its conversation or beside its message box')
      for (const panel of windows.keys()) {
        const { box, foot, input } = layout.get(panel)
        for (const el of [box, foot, input]) if (el) untint(el)
        if (foot && touched.get(foot)?.has('background-color')) unset(foot, 'background-color')
      }
    }
    const isTinted = misses.length === 0
    lastWindows = lastWindows.map(each => ({ ...each, isTinted }))

    // Repo names everywhere: colored text, the repo's emoji in front when it has none.
    const labels = []
    for (const el of leaves(document.body)) {
      if (skip(el)) continue
      const repo = known[plain(el.textContent || '')]
      if (!repo) continue
      set(el, 'color', nameText(repo[0]))
      set(el, 'font-weight', '700')
      const hasIcon = LEAD.test((el.textContent || '').trim()) || LEAD.test((el.parentElement?.textContent || '').trim())
      if (!hasIcon) el.setAttribute('data-wt-icon', repo[1])
      seen.add(el)
      labels.push(el)
    }

    // The sidebar's thread rows: named by their session, each with a title box (see HEALTH). With
    // rows of another kind only, or no title boxes, no thread is colored.
    const threads = [...document.querySelectorAll('[data-row-key^="code:"]')]
    const isSidebarKnown = threads.length > 0 ? threads.some(row => row.querySelector('[data-row-label]')) : !(windows.size > 0 && document.querySelector('[data-row-key]'))
    if (isSidebarKnown) pass('sidebar')
    else fail('sidebar', threads.length > 0 ? 'thread rows without a title box ([data-row-label])' : 'sidebar rows, but none named code:<session>')
    const sideRows = isSidebarKnown ? threads : []
    // What the threads sit on: the first solid background around the first of them.
    let side = null
    for (let el = sideRows[0]; el && !side; el = el.parentElement) side = solid(getComputedStyle(el).backgroundColor)
    side ??= app.ground

    // The app's own title colors in the sidebar (a selected thread's, the others'): read from
    // titles this script has not colored, and kept, so a fill under a title keeps each of them
    // readable whichever the app shows there (a fill checked against the app's main text only
    // left the fainter title of a thread the app had not selected at 3.2).
    const rowMode = isDark() ? 'dark' : 'light'
    if (!rowTexts.has(rowMode)) rowTexts.set(rowMode, new Map())
    for (const row of sideRows) {
      const label = row.querySelector('[data-row-label]')
      const words = label && (leaves(label)[0] ?? label)
      if (!words || touched.get(label)?.has('color') || touched.get(words)?.has('color')) continue
      const css = getComputedStyle(words).color
      const text = textOf(paintOf(css))
      if (text && contrast(ink(text, side), side) >= TEXT_CONTRAST) rowTexts.get(rowMode).set(css, text)
    }
    const titles = [app.texts[0], ...rowTexts.get(rowMode).values()]

    // Sidebar threads: hover in the repo's color (the thread's own folder, else its heading, else
    // the title emoji).
    const hovers = new Map()   // row -> its hover tint, for the soft title color below
    for (const row of sideRows) {
      const label = row.querySelector('[data-row-label]')
      if (!label) continue
      const title = label.textContent.trim()
      let group = row.parentElement, heading = null
      for (let i = 0; group && i < 6; i++, group = group.parentElement) {
        const inside = labels.filter(l => group.contains(l) && !row.contains(l))
        if (inside.length === 1) { heading = inside[0]; break }
        if (inside.length > 1) break
      }
      const rowSid = row.getAttribute('data-row-key').slice(5)
      const folder = roomOf(rowSid) ?? folderOfSid.get(rowSid)
      const hoverColor = (folder && known[folder]?.[0]) || ((heading && known[plain(heading.textContent || '')]?.[0]) ?? titleColor(TITLE.exec(title)?.[1]))
      if (hoverColor) {
        row.setAttribute('data-wt-row', '')
        const hover = fill(hoverColor, 0.16, side, titles)
        set(row, '--wt-hover', hover)
        hovers.set(row, hover)
        seen.add(row)
      }
    }

    // Open threads: their color instead of the app's grey; the focused one clearly.
    rows = 0
    document.querySelectorAll('[data-wt-open]').forEach(row => row.removeAttribute('data-wt-open'))
    // Last paint's fills and bars come off first. A nested thread has no pill of its own, so its
    // box is the row, which the hover color above keeps in use: the clean-up at the end never
    // cleared it, and a thread left in a window kept its fill.
    for (const pill of pills) {
      unset(pill, 'background-color')
      unset(pill, 'box-shadow')
      pill.removeAttribute('data-wt-pill')
    }
    pills = new Set()
    // The focused window last: when two windows show one thread, its row stays filled.
    for (const [panel, info] of [...windows].sort(([a], [b]) => (a === focus) - (b === focus))) {
      const row = isSidebarKnown ? rowOf(info.sid) : null
      if (!row) continue
      rows++
      const pill = pillOf(row)
      pill.setAttribute('data-wt-pill', '')
      pills.add(pill)
      const isFocused = panel === focus
      if (isFocused) {
        // The fill keeps the title readable as the app shows it now: its main text when the app
        // has the thread selected, a fainter one when not (then the fill is fainter too). A soft
        // color of this script's from the last paint comes off first (the thread of the window
        // you are in keeps the app's text).
        const label = row.querySelector('[data-row-label]')
        for (const el of label ? [label, ...leaves(label)].filter(el => !labels.includes(el)) : []) if (touched.get(el)?.has('color')) unset(el, 'color')
        const words = label && (leaves(label)[0] ?? label)
        const shown = words ? textOf(paintOf(getComputedStyle(words).color)) : null
        set(pill, 'background-color', fill(accent(info), 0.3, side, [app.texts[0], shown]))
        row.removeAttribute('data-wt-open')
      } else {
        row.setAttribute('data-wt-open', '')
        seen.add(row)
      }
      set(pill, 'box-shadow', `inset ${isFocused ? 4 : 2}px 0 0 ${accent(info)}`)
      seen.add(pill)
    }

    // Thread titles: soft text in their folder's color, and another folder's emoji in front (see
    // FOLDERS). The selected thread keeps the app's text: the focused window's (it has its fill),
    // or one the app shows in a window this script gives no color; its emoji is still drawn. Every
    // row takes the folder known for its session, else its heading's: whether a row is nested
    // cannot be told from the page (in the app a nested row has a .group box too), and a top-level
    // thread runs in its heading's folder anyway. With no color from either, a 💬 or 🔧 title takes
    // the color of the thread above it. A title that starts with an emoji or role mark gets none
    // in front.
    const focusSid = focus ? windows.get(focus)?.sid : null
    const tintedSids = new Set([...windows.values()].map(info => info.sid))
    const shownSids = new Set([...document.querySelectorAll('.epitaxy-chat-panel [data-session-id]')]
      .filter(el => visible(el.closest('.epitaxy-chat-panel'))).map(el => el.getAttribute('data-session-id')))
    const isLabel = new Set(labels)
    let parent = null
    // A work room from another folder that the saved script has no folder for: its colors band stays.
    let isNewOther = false
    for (const row of sideRows) {
      const label = row.querySelector('[data-row-label]')
      if (!label) continue
      const sid = row.getAttribute('data-row-key').slice(5)
      const title = label.textContent.replace(/[\p{Co}\p{Cf}]/gu, '').trim()   // icon glyphs and invisible marks out
      const section = row.closest('[class*="group/section"]')
      const heading = repoOfSid.get(sid) ?? null
      const folder = roomOf(sid) ?? folderOfSid.get(sid) ?? heading
      // A heading spelled unlike every saved name cannot be compared: no emoji is guessed.
      const isOther = !!folder && !!heading && !!known[heading] && !isSameLook(folder, heading)
      if (isOther && said.fresh[sid] === folder && ROOMS[sid] !== folder) isNewOther = true
      let color = (folder && known[folder]?.[0]) || null
      if (!color && isRoleTitle(title) && parent?.section === section && parent.color) color = parent.color
      parent = { section, color }
      const parts = [label, ...leaves(label)].filter(el => !isLabel.has(el))   // a repo's name: colored as one above
      // A title the app renamed in place may have been a repo's name at the last paint.
      for (const el of [label, ...label.querySelectorAll('[data-wt-icon]')]) if (!isLabel.has(el)) el.removeAttribute('data-wt-icon')
      // A title that is a repo's name has that repo's emoji already (see above).
      const isName = isLabel.has(label) || leaves(label).some(el => isLabel.has(el))
      const mark = isOther && known[folder]?.[1] && !LEAD.test(title) && !isName ? known[folder][1] : null
      if (mark) {
        // On the box that holds the title's text, so the emoji is on its line: the app wraps the
        // text in a block box of its own (it cuts a long title with "…"), and an emoji in front of
        // that box, on the label, took a line of its own.
        const box = [label, ...label.querySelectorAll('*')].find(el => [...el.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim())) ?? label
        box.setAttribute('data-wt-icon', mark)
        if (!touched.has(box)) touched.set(box, new Set())   // so a paint without it clears it
        seen.add(box)
      }
      // The app's text: a color from the last paint goes here, as the emoji keeps the label in use.
      if (!color || sid === focusSid || (shownSids.has(sid) && !tintedSids.has(sid))) {
        for (const el of parts) if (touched.get(el)?.has('color')) unset(el, 'color')
        continue
      }
      const soft = softText(color, hovers.get(row))
      for (const el of parts) {
        if (touched.get(el)?.has('font-weight')) unset(el, 'font-weight')
        set(el, 'color', soft)
        seen.add(el)
      }
    }

    // A band that only offers to save colors already shown here: hidden (see BANDS), unless a work
    // room from another folder waits to be saved (see LIVE).
    const quiet = isNewOther ? new Set() : said.quiet
    for (const el of document.querySelectorAll('[data-wt-band]')) if (!quiet.has(el)) el.removeAttribute('data-wt-band')
    for (const owner of quiet) {
      if (owner.matches('.epitaxy-chat-panel')) owner.setAttribute('data-wt-band', '')
      else set(owner, 'display', 'none')
      seen.add(owner)
    }
    watchRoots()

    // Rings left from an earlier layout go, even on boxes still in use.
    for (const el of document.querySelectorAll('[data-wt-ring]')) {
      if (rings.has(el)) continue
      el.removeAttribute('data-wt-ring')
      for (const prop of RING_PROPS) if (touched.get(el)?.has(prop)) unset(el, prop)   // only what this script set
    }
    for (const el of [...touched.keys()]) if (!seen.has(el)) clear(el)
    painted = confirmed.text   // only after a whole paint: a failed one is tried again on the next look
    say()
  }

  // Redraw at most every 0.4 s while the app changes, and when focus or size changes. A repaint
  // that stops half-way (the app took a box away in the middle of it, or a layout this script
  // does not know) is tried once more at once. If that stops too, everything drawn is taken off,
  // so the page is never left half-painted, and the next change tries again (see HEALTH).
  let timer = null
  const safePaint = () => {
    for (const isLast of [false, true]) {
      try { paint(); return pass('script') } catch (error) {
        if (!isLast) continue
        console.warn('window-tint: repaint failed', error)
        for (const el of [...touched.keys()]) clear(el)
        pills = new Set()
        lastWindows = []
        rows = 0
        fail('script', String(error?.message ?? error))
        say()
      }
    }
  }
  const soon = () => { if (!timer && !isOff) timer = setTimeout(() => { timer = null; safePaint() }, 400) }
  // Only changes a repaint can use: windows, sessions, sidebar rows and live labels coming or
  // going, and anything outside the windows (the sidebar). Inside a window the conversation
  // (Claude's streamed text, tool output, what you type) changes many times a second and is
  // never painted, so it is ignored.
  const KEY = `.epitaxy-chat-panel, [data-session-id], .epitaxy-prompt, [data-cds="ChatComposer"], [data-row-key], ${LIVE_SEL}`
  const QUIET = '.cm-editor, [contenteditable="true"], .xterm'
  const counts = node => node.nodeType === 1 && (node.matches(KEY) || !!node.querySelector(KEY))
  const isLive = value => (value ?? '').startsWith(LIVE)
  // The mods' drawings: Claude desktop 2.42304 replaces their boxes ([data-plugin-drawn]) about
  // 48 times a second and redraws inside their shadow roots (the band's glow), so neither ever
  // repaints by itself. They only ask for a look at the live labels (at most every LABEL_MS). A
  // new reading is confirmed when the same text is seen on CHANGE_LOOKS looks in a row, or on
  // LOSS_LOOKS when labels only went away (a box the app fills a moment after adding it is not a
  // label gone); only a confirmed change repaints.
  const LABEL_MS = 250, LABEL_JITTER_MS = 40, CHANGE_LOOKS = 2, LOSS_LOOKS = 4
  let confirmed = readLabels(), painted = null, labelTimer = null, pending = null, looks = 0, isOff = false
  const lookAtLabels = () => {
    clearTimeout(labelTimer)
    labelTimer = null
    if (isOff) return
    watchRoots()
    const now = readLabels()
    if (now.isBetween) return labelsSoon()   // the app is between two boxes: look again
    if (now.text === confirmed.text) {
      pending = null
      if (painted !== confirmed.text) soon()   // the last paint failed: again
      return
    }
    looks = pending === now.text ? looks + 1 : 1
    pending = now.text
    const had = new Set(confirmed.text.split('\n'))
    const isLoss = now.text === '' || now.text.split('\n').every(line => had.has(line))
    if (looks < (isLoss ? LOSS_LOOKS : CHANGE_LOOKS)) return labelsSoon()
    confirmed = now
    pending = null
    soon()
  }
  // A little jitter, so looks never fall in step with boxes the app replaces at a steady rate.
  const labelsSoon = () => { if (!labelTimer && !isOff) labelTimer = setTimeout(lookAtLabels, LABEL_MS + Math.random() * LABEL_JITTER_MS) }
  const drawn = node => node.nodeType === 1 && (node.matches(HOSTS) || !!node.querySelector(HOSTS))
  const LABELS = 'labels'   // matters(): look at the labels, no repaint yet
  const matters = record => {
    const root = record.target.getRootNode?.()
    if (root instanceof ShadowRoot) return LABELS
    if (record.type === 'childList') {
      const nodes = [...record.addedNodes, ...record.removedNodes].filter(node => node.nodeType === 1)
      if (nodes.length > 0 && nodes.every(node => drawn(node) && !counts(node))) return LABELS
    }
    if (record.type === 'attributes') {
      if (record.attributeName === 'alt' || record.attributeName === 'aria-label') {
        return isLive(record.target.getAttribute(record.attributeName)) || isLive(record.oldValue)
      }
      return true   // data-session-id, data-row-key
    }
    const el = record.target.nodeType === 1 ? record.target : record.target.parentElement
    if (!el || el.closest(QUIET) || el.closest('#window-tint-notice, #window-tint-probe')) return false
    if (!el.closest('.epitaxy-chat-panel')) return true
    return record.type === 'childList' && [...record.addedNodes, ...record.removedNodes].some(counts)
  }
  const observer = new MutationObserver(records => {
    let isDrawing = false
    for (const record of records) {
      const verdict = matters(record)
      if (verdict === true) { labelsSoon(); return soon() }   // a label in the page itself may have changed too
      if (verdict === LABELS) isDrawing = true
    }
    if (isDrawing) labelsSoon()
  })
  // The mods' shadow roots are not part of the page's tree, so each is watched on its own once
  // it is there (looked for on each repaint, each look at the labels and the number clock).
  const WATCH = { childList: true, subtree: true, attributes: true, attributeFilter: ['alt', 'aria-label'] }
  const watched = new WeakSet()
  const watchRoots = () => {
    let added = false
    if (isOff) return added
    for (const host of document.querySelectorAll(HOSTS)) {
      const root = host.shadowRoot
      if (!root || watched.has(root)) continue
      watched.add(root)
      observer.observe(root, WATCH)
      added = true
    }
    return added
  }
  // Size changes without any page change (a side panel closed, a splitter dragged) redraw too.
  const sizes = 'ResizeObserver' in window ? new ResizeObserver(soon) : null
  observer.observe(document.body, {
    childList: true, subtree: true, characterData: true,
    attributes: true, attributeOldValue: true, attributeFilter: ['alt', 'aria-label', 'data-session-id', 'data-row-key'],
  })
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] })
  // Capture phase: the app cannot stop a click from reaching these.
  document.addEventListener('focusin', choose, true)
  document.addEventListener('pointerdown', choose, true)
  window.addEventListener('resize', soon)
  const numberClock = setInterval(numberTick, NUMBER_TICK)

  // Set before the first paint, so even a failed one can be turned off by the next Run.
  window.__windowTint = {
    off() {
      isOff = true
      observer.disconnect()
      sizes?.disconnect()
      document.removeEventListener('focusin', choose, true)
      document.removeEventListener('pointerdown', choose, true)
      window.removeEventListener('resize', soon)
      clearTimeout(timer)
      clearTimeout(labelTimer)
      clearTimeout(retry)
      clearTimeout(checkTimer)
      clearInterval(numberClock)
      style.remove()
      notice.remove()
      probe.remove()
      for (const el of [...touched.keys()]) clear(el)
      delete window.__windowTint
    },
    get paints() { return paints },   // repaints since this run, for checking it stays quiet
    shade: windowShade,               // a window's shade (hex, number), for checks
    soft: softText,                   // a thread title's soft shade of a color, for checks
    get windows() { return lastWindows },   // each window at the last paint: repo, number, shade, focus, tint on show
    get health() { return Object.fromEntries([...health].map(([part, each]) => [part, each.why])) },   // the parts not drawn now, and why (see HEALTH)
    get notice() { return notice.hidden ? '' : noticeLine.textContent },   // the line on the page now
    wash,                             // a window's tint of a surface ({ color, n }, weight, surface), for checks
  }
  safePaint()
  // The answer counts the windows on the page too: one whose color tint has not named yet (a new
  // repo, or its label is still to come) takes it on a later repaint, so "0 windows" alone said
  // nothing.
  const all = [...document.querySelectorAll('.epitaxy-chat-panel')].filter(visible).length
  const notDrawn = [...health.keys()].map(part => PARTS[part])
  return `window-tint on · ${lastWindows.length} of ${all} window(s) colored · ${rows} open thread(s)`
    + (lastWindows.length < all ? ' · the others take their color when tint names it' : '')
    + (notDrawn.length > 0 ? ` · ⚠️ not drawn: ${listed(notDrawn)}. The Claude app changed its layout; ask Claude to repair the tint.` : '')
})()
