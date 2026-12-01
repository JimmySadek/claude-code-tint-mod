# Changelog

All notable changes to this mod. Versions follow [semantic versioning](https://semver.org/) as described in [docs/releasing.md](docs/releasing.md).

## [2.0.1] - 2026-12-01

Repair of the desktop tint for Claude desktop 6.28899.6. Fitted to three snapshots of the real app's page (1 December 2026) and checked on their redrawn copies. Seen in the real app on 1 December 2026: dark mode with one window, and dark and light mode with two windows of two repositories at once. Opening and closing a side panel was not tried on its own.

### Fixed
- **A changed app layout no longer leaves a half-drawn tint.** On Claude desktop 6.28899.6 the 2.0.0 script tinted the top bar but not the conversation, and drew a square outline around the message box. The script now checks each part it needs at every repaint, and checks the result on the page. A part that fails is switched off as a whole: the app's own look stays there.
- **Text stays readable on a tinted window.** The tint is now the app's own surface color with a little of the repository's hue and a small step in lightness, and the step is taken back until the app's text keeps a contrast of 4.5 (or what the app itself has, when that is lower). On the mock of the new layout, 2.0.0 left muted text at 4.29 and 3.77.
- **Repository names in the sidebar stay readable.** A name in its repository's color is moved in lightness until it has a contrast of 4.5 on the sidebar. 2.0.0 drew a dark blue name at 1.49 on the dark sidebar.
- **A window is tinted on Claude desktop 6.28899.6.** There a window and every box in it are see-through, and the tile around the window paints its background. The tint now goes on the box that paints the window, found by how it is drawn, through the app's own variable for it (`--tile-page-ground`). The app's own line on the tile is not overwritten. The Terminal beside a window keeps the app's color.
- **The app's see-through text colors are read.** 6.28899.6 writes its text in white or black with an alpha (`--cds-text-primary: #ffffffed`). The first repair read solid colors only, found no text color, and switched everything off in the real app. A text color is now read with its alpha and judged as it looks on the surface under it.
- **A light repository color gets its tint on the dark page.** The app's faint text reads at 3.8 on its own dark page, and a little less on any colored page whatever the lightness. It may now lose 6% of its contrast at most. Asking it to lose nothing left a light color with no tint at all. Text that reads at 4.5 or more still keeps 4.5.
- **No dark block under the message box.** Where a tile paints the window, the tint runs through the bottom area, and the message box takes the window's tint too (6.28899.6 paints it in `--cds-surface-popover`, which the script now tints). The self-check also looks at the boxes around the message box: one still in the app's color switches the tint off.
- **The ring fits the tile and can be seen.** It sits on the tile's own edge with the tile's own corners (a round ring on a square tile left tinted corners outside it). A dark repository color gave a ring you could not find on a dark window: the ring's color is now moved in lightness until it has a contrast of 3 against the window's tint for the window you are in, and 2 for the others.
- **The title of the thread you are in reads on its fill.** The fill was checked against the app's main text only. A thread the app has not selected has a fainter title, which read at 3.2 on the fill. The fill now keeps the title readable as the app shows it.
- **A backdrop behind the windows.** When the app shows a picture behind its windows, nothing paints a window, so a tint cannot show. The script then tints no window and fills nothing, and says so in its one line.
- **Turning the tint off gives the app back its own lines.** Where the script wrote over a line the app had on a box (a variable on a tile), that line is put back, not removed.
- **The outline sits on the message box itself.** The box is found by its shape, the rounded box drawn around the text input, and no longer by a class name of the app.

### Added
- **One plain line when something is off.** A part that stays off for three seconds puts one line at the bottom of the app: what is not drawn, and that the Claude app changed its layout. The same words end the script's answer in the Console. The × hides the line until it changes.
- **Page checks without the app.** `node tests/page/run.mjs` runs `desktop/tint.js` on mock pages in headless Chromium: light and dark, a healthy page, and one page per broken part. 2.0.0 fails 19 to 20 of the checks in `tests/page/layout-check.html`; this script passes all of them.
- **A check on the real page.** `node tests/page/real-page.mjs <scan.json>` runs the script on a redrawn snapshot of your own app and reports each window, the ring, the sidebar and the text contrast. `tests/page/tiles-6x.html` is a mock built from what the snapshots measured; the script before this fit fails 21 of its checks.
- **Scan, version 2.** `/mod_tint css scan` now copies a snapshot that can be redrawn outside the app (`tests/page/replica.mjs`), with conversation text replaced by "x" letters. It also records which parts the self-check switched off.

### Changed
- **No app color is written into the script.** The surface and text colors are read from the page at every repaint, per window, so a new palette of the app needs no new script.

## [2.0.0] - 2026-11-10

Tint now only colors your windows. It no longer names sessions. **1.14.0 is the last version with naming.** If you rely on it, stay on 1.14.0, or let whatever starts your sessions name them.

### Removed
- **Session naming.** Tint no longer sets, suggests or checks a session's title:
  - No hidden title reminder at your prompts, so Claude is no longer asked to rename a session when its topic drifts.
  - No title from tint's hooks in the terminal or the desktop app.
  - Old titles are left as they are: a repository's emoji, the form before 1.9.0 (`🧪1️⃣ Topic`) and a hub's keycap number are no longer removed or kept by tint.
- **`/mod_tint name` and `/mod_tint titles`.** Both commands are gone. Typed now, Claude says that tint does not name or number windows and changes nothing.
- **The `name` and `titles` fields of tint's tool** (`mcp__tint__set`). It still takes `icon`, `color`, `hidden`, `frame`, `pattern` and `undo`.
- **The window number in the terminal strip.** The strip shows the repository's emoji and name only.

### Unchanged
- Every window of a repository still gets its own shade. A hidden slot picks it and is never shown.
- `desktop/tint.js` is unchanged, so there is no new desktop script and no app restart for this.
- Saved data in `~/.claude/window-tint/` stays where it is. An old `pastIcons` list in `repos.json` is left there, unread.

Checked with the test suite: `tests/no-naming.test.ts` fails on 1.14.0 and passes here, and all 70 tests pass. Not yet tested in the real app.

## [1.14.0] - 2026-11-04

### Changed
- **A title that starts with a keycap number keeps it.** A hub can now carry a fixed number in front of its title, `2️⃣ CM · pricing calculator` (one-repo's helper numbers its hubs; work rooms get none). Up to 1.13.5 tint had no notion of it: the hidden title note asked for `"<Project> · <main topic>"` with nothing in front and said "Do not add an emoji or a number", so Claude could drop the number on its next rename, and a window name (`/mod_tint name`) set a terminal title without it. A leading keycap `1️⃣` to `9️⃣` (also without its presentation selector) or `🔟`, followed by a space or alone, now stays in front, before any role mark: the note says to keep it as it is and never add or change a number, and asks for `"2️⃣ <Project> · <main topic>"` (or `"2️⃣ <window name>"`). A repository's emoji after it still goes (`2️⃣ 🧪 Lab · x` becomes `2️⃣ Lab · x`). A title without a number is told not to add one, now also when it has a role mark or a repository emoji to drop (a work room's usual title). Tint's own window numbers stay out of titles, as since 1.9.0, and the form before 1.9.0 (`🧪1️⃣ Topic`, emoji then keycap) still loses both. Two new checks in `tests/titles.test.ts`: 1.13.5 fails both (no keep line for `2️⃣`, and the window name drops it); this one passes all 77 tests. Tested in the test suite only, not yet in the real app. No new desktop script needed.

## [1.13.5] - 2026-10-23

### Fixed
- **The New colors band no longer comes back with every work room.** From 1.13.1 the band stayed on screen whenever a work room from another folder started, only to save that room's emoji for after the next app start. The room already showed its emoji and color, so the band looked like an update that was not there, and a one-repo hub that starts rooms all day saw it many times. Rooms alone now draw no row and no button: the band only carries them, as the picture the running script reads, and the mod no longer sends the `"fresh"` list that kept it on screen. Also next to a new-version notice, rooms alone add no **New colors** row. New rooms are saved with the next real **Update** (a new color, or a new script). `desktop/tint.js` is unchanged, so this brings no script update and no restart: the script already saved hides the band once every open session runs the new mod (`/reload-plugins`, or the next app start). `tests/desktop.test.ts` checks that two new rooms draw no row and send no `"fresh"` list, and that a real color change still brings the offer and saves them.

### Changed
- **Buttons that quit Claude ask once more.** **Color the app** and **Update** quit and reopen the app, which stops any session still working. A first click now only asks (⚠️ Claude quits now and stops any session that is still working), with **Restart** to go ahead and **Cancel** to go back. A click that only asked belongs to that offer: when the offer goes away and comes back, it starts unasked again. `tests/desktop.test.ts` checks that one click opens nothing, that Cancel runs nothing, and that an old ask does not carry over (it fails without that reset). Tested in the test suite only, not yet in the real app. The rooms-only case next to a new-version notice is checked by reading the code only.

## [1.13.4] - 2026-10-21

### Fixed
- **A desktop session's title is no longer replaced by its folder name.** A one-repo session started as `Global rules · Direct pushback` showed `one-repo` after a message sent mid-turn. The hook returned a title on every prompt and at session start, and with no title yet it fell back to the bare folder name (`one-repo`). Up to 1.13.3 the desktop app ignored a hook's title; it now puts it over the one it made. On the desktop (the surface, or the app's session id when the surface has not joined yet) the hook now never sets a title: the hidden note asks Claude to rename, as before. In the terminal it sets one only when that changes something (a repository's emoji dropped, or the window name), and never the bare folder name. Three new checks in `tests/titles.test.ts`: 1.13.3 fails all three (it returns `lab-notes`), this one passes. The transcript of the session above shows the hook writing `one-repo` from its start until Claude renamed it. Tested in the test suite only, not yet in the real app.

## [1.13.3] - 2026-10-19

### Fixed
- **A work room's emoji sits on its title's line again.** In 1.13.2 the emoji in front of a work room from another folder (`🤖 AZKA Bot · In-depth method study`) took a line of its own above the title, so the row was two lines tall. The script drew it in front of the whole title, and the app keeps a title's text in a block box of its own (it cuts a long title with "…"), so the emoji went on the line before that box. It is now drawn inside the box that holds the text, with a line height that does not make the row taller. `tests/page/nested-rooms.html` now gives each title such a box: each work room's row must be as tall as one without an emoji, with the emoji in the text's own box, and a long title must still be cut with "…". The 1.13.2 script fails 8 of its 23 checks (rows 43px tall instead of 24.5px); this one passes all 23. Found in the real app (Claude desktop, after **Update**); the fix is checked on the mock page only. Needs the new desktop script once: the band offers **Update**.

## [1.13.2] - 2026-10-19

### Fixed
- **A work room from another folder gets its emoji and color in the sidebar, as its hover already did.** In 1.13.1 a work room under another folder's heading (`BAM UI · Screen audit` running in bam-ui, under 🔮 one-repo) kept the heading's lilac text and got no emoji. The script looked for a thread's own folder only on a row with no `.group` box, taking that as the sign of a nested thread; in the app a nested row has that box too, so every row took its heading's folder. Every row now takes the folder known for its session (the saved rooms, the live label, or its open window), else its heading's. A top-level thread runs in its heading's folder, so it looks the same as before. A work room whose folder is not known yet now takes its heading's color instead of the app's grey. A new browser check, `tests/page/nested-rooms.html`, runs the script on a mock sidebar whose nested rows have a `.group` box, as in the app: `BAM UI · Screen audit` (bam-ui), `FPS Labs · BAM burst icon` (.design-systems) and `AZKA Bot · In-depth method study` (AZKA-BOT) must each get their folder's emoji and the soft color of a thread under that folder's own heading. The 1.13.1 script fails those 9 checks; this one passes all 14. Not yet tested in the real app. Needs the new desktop script once: the band offers **Update**.

## [1.13.1] - 2026-10-18

### Fixed
- **The folder a thread runs in picks its emoji and color, never its title's words.** 1.13.0 read the project from a title (`EPT · Match Room refresh`) and gave a thread in one-repo another project's emoji and color, though it was one-repo work. Now a thread under its own folder's heading has no emoji and takes a soft shade of that folder's color: `BAM UI · App design direction` and `EPT · Match Room refresh` under 🔮 one-repo are both one-repo's purple. Only a thread from another folder, nested under the session that started it (a work room), gets that folder's emoji in front and its soft color: `📚 BAM UI · Screen audit` when it runs in bam-ui. The desktop script draws that emoji; the title stays as it is. The selected thread keeps its fill and the app's text. Tested on a mock page; not yet in the real app. Needs the new desktop script once: the band offers **Update**.
- **A work room's folder is known with its window closed too.** The sidebar gives a nested thread only its parent's heading, so each session now notes its folder in `~/.claude/window-tint/rooms.json` by the desktop app's own id for it (the one variable `CLAUDE_CODE_HOST_SESSION_ID`, the id the sidebar keys its row by; no other variable is read). The script gets these folders saved with it (`ROOMS`) and, for sessions started since, from the live label in the band. When a new work room from another folder starts, the **New colors** band stays visible so you can save it for after the next app start (**Update** quits and opens Claude, as before; **Later** waits for the next room, and the rooms put off keep no band up). A new session in its heading's own folder brings no band: the running script hides it (in a window that just opened it can show for about a second first), and before **✅ Done** in an app start rooms bring no offer at all. Without the variable (a terminal session) the folder is known once the window has been open, as before; until then a nested 💬 or 🔧 thread takes the color of the thread above it, and any other stays as the app draws it.
- **Titles carry no project emoji again, as in 1.12.0.** Any emoji a repo in `repos.json` has or had goes from a title's start, so the emoji 1.13.0 added (`⚽ EPT · Match Room refresh`) go too: the hidden title note asks Claude once, on the session's next prompt. A thread never prompted again keeps it until it is renamed. Role marks (💬, 🔧) and an emoji no repo has stay. The `labels` lists and the `topic:` names of 1.13.0 are no longer read; an entry with no folder of its own (`"EPT": {"icon": "⚽"}`) still lets its emoji be found and dropped.

## [1.13.0] - 2026-10-18

### Changed
- **A thread about another project starts with that project's emoji again.** 1.12.0 dropped every repo emoji from titles, but the sidebar groups threads by folder, so threads about different projects in one folder (BAM, Veheri, AZKA under one-repo) all looked alike. Now a title shows the emoji of the project it names only when that project is not the folder's own: `📚 BAM UI · App design direction` under the 🔮 one-repo heading, `One-repo · Colleagues` with none. The project is the title's words before ` · `, found by name in `repos.json`: a repo's folder name (`AZKA Bot` matches `AZKA-BOT`: case does not matter, and a space, `-` and `_` count as the same), its other folders, or a new optional `labels` list (`"labels": ["BAM", "BAM UI"]`). A project with no folder of its own is an entry with an emoji and labels but no color (`"EPT": {"icon": "⚽", "labels": ["EPT"]}`). A project tint does not know, or two projects of one name with different emoji, get no emoji: never a guess. Labels are set by hand in `repos.json`; no command adds them yet, and `/mod_tint reset` keeps them.
- **Only the folder's own emoji is dropped from a title's start** (its emoji now or before, and a color square). Another project's emoji stays, or is replaced by the right one for the project the title names. Two of the folder's own emoji in a row both go. After 💬 or 🔧 any repo's emoji still goes (`💬 📚 BAM · Why` becomes `💬 BAM · Why`), and the old keycap form (`🧪1️⃣`) still loses emoji and number.
- **The hidden title note** asks Claude once to start the title with the project's emoji when the project is another folder's, and with none when it is this folder's own. It names the emoji, and tells Claude never to guess one. Tested in the test suite; not yet in the real app. A folder with a saved color still colors its heading and windows from `repos.json`; only a folder with no saved color takes its color from a title's emoji.

### Added
- **Sidebar threads take their project's color as soft text.** A thread's title in the desktop sidebar is drawn in a softer shade of the color of the project it names (the same lookup as the emoji above): `📚 BAM UI · App design` in BAM green under the 🔮 one-repo heading, `One-repo · Colleagues` in one-repo's purple. A 💬 or 🔧 thread nested under another takes that thread's color. A title that names no project tint knows stays grey, never a guess. The selected thread keeps its fill, ring and the app's text, as in 1.12.0; a thread open in another window keeps its thin bar. The shade is moved away from the background until its contrast is at least 4.5 against the sidebar's surfaces and the row's own hover tint, in light and dark mode. A name two projects share with different emoji or colors gives no color. Tested on a mock page: the rules above, focus moving between two windows, dark mode, and contrast for the 18 saved repo colors and for extreme ones (pure yellow, white, blue, magenta), all at 4.5 or above; not yet tested in the real app. Needs the new desktop script once: the band offers **Update**.

## [1.12.0] - 2026-10-18

### Changed
- **Thread titles no longer start with the repo's emoji.** The desktop sidebar groups threads under their project's heading, and the heading already shows the emoji, so every thread repeated it (🧪 on each Claude-Labs thread). A title is now `Project · topic`. Role marks stay: 💬 for a side chat, 🔧 for a helper. Any emoji a repo has or had (this one's or another's, so a work room named with its project's emoji too), a color square and the old keycap form (`🧪1️⃣`) are dropped; any other emoji is the title's own and stays. The hidden title note now asks Claude once to drop such an emoji instead of adding one, on any prompt, so work rooms are cleaned too. A window name (`/mod_tint name`) is the whole title, after a kept role mark or the title's own emoji. A repo emoji right after a role mark (`💬 🧪 Lab · Why`) goes too, and `🖌` and `🖌️` count as the same emoji. The terminal strip and the live label still show the emoji. No new desktop script needed. Tested in the test suite; not yet in the real app.

## [1.11.1] - 2026-10-18

### Fixed
- **A thread you left no longer keeps its filled highlight in the desktop sidebar.** A thread nested under another has no rounded pill of its own, so the desktop script colored its whole row. That row also takes the hover color when it has one, which kept it in use, so the clean-up after each repaint never took the fill and bar off it. After you moved to another thread, in one window or in split view, the nested thread stayed filled as if you were still on it. Each repaint now takes the last repaint's fills and bars off first. A nested thread with a rounded box of its own is highlighted on that box instead of the whole row. Found with a check in the real app (Claude desktop 2.42304: one window, switching from a nested thread to another one left both filled) and reproduced on a mock page with an earlier build of this fix. A nested thread now also takes the hover color, and loses the app's grey while it is open in another window.
- **Only the window you are in gets the filled highlight and the strong ring.** The desktop script took the window holding the keyboard as the one you are in. A click on a window's conversation, or one or two clicks on a sidebar thread, leave the keyboard where it was, so in split view an older window (often one just opened with a double click) kept the highlight while you worked elsewhere. Now your last click or keyboard focus inside a window picks it, and a click on a sidebar thread picks the window that shows it, as soon as the app shows it. Switching back to the app, a right click and a thread's … menu do not move it, and a click in a window without a tint leaves no other window filled. Other open threads keep a thin bar, also when the app gives one its own grey.

Tested on a mock page: one window switched six times between top-level and nested threads, by one click and by a double click; split view in 14 steps (a click in a conversation, one click and a double click on a thread, the keyboard, a repo heading, switching back to the app, a right click, a thread's … menu, a window without a tint). Not yet tested in the real app. Needs the new desktop script once: the band offers **Update**.

## [1.11.0] - 2026-10-17

### Added
- **10 shades per repo instead of 5.** Window 1 is still exactly the repo's own color; windows 2 to 10 each take a step in perceived lightness, hue (at most 35 degrees) and chroma, worked out in OKLCH so they stay clearly different from each other in light and dark mode, also for very light colors (#CB93CF) and very dark ones (#883C24, #7F642C). Lightening and darkening alone ran into white or black by shade 8. No shade is lighter or darker than a band that still shows on a white or a dark background, and a very light or dark repo color (a bright yellow, a navy) steps from the nearest end of that band, so its shades do not collide. The shades go farthest first: window 2 takes the shade most different from window 1, window 3 the one most different from both, and so on (worst case over all 16 saved repo colors), so the 2 to 4 windows you usually have open get the most different shades. The smallest difference among the first 2, 3, 4 and 5 windows went from 9.8, 8.8, 6.9 and 6.9 to 11.0, 9.8, 8.8 and 7.1 (OKLab ΔE×100); new windows still take the lowest free number. The 11th window wraps to the first. In the desktop app a window's background tint now takes its shade too, not only its ring. The terminal strip uses the same shades. Measured across all 16 saved repo colors, the closest two of a repo's 10 shades differ by at least 6.4 OKLab units (ΔE×100); the 5 shades before differed by as little as 4.6. See `assets/images/shades.png`. Needs the new desktop script once: the band offers **Update**.

### Fixed
- **Messages in the desktop app no longer blink.** tint hooked the drawing of your messages for its optional frame, even with the frame off. In Claude desktop 2.42304 a plugin that hooks a component has every instance of it drawn through plugins, so every message sat in a mod's box that the page drew again on each session-wide redraw, and the bubble faded out and back in (every half second while tint's band was animating, less often after). The frame is now a plugin option, kept in step with `/mod_tint frame on` and `off`: while no repo has its frame on (the default) tint has no hook on messages at all, and the app draws them itself. Turning the frame on or off reloads tint once. The option is one switch for all windows, so while any repo has the frame on, every window's messages are drawn through tint again (and can flicker); `/mod_tint frame on` says so. The option is hidden in `/config`: `repos.json` decides. Found from the app's page code and the engine's own description of `hooked`; tested in the test suite, not yet in the real app.
- **The desktop band stands still.** Its color strip no longer moves and its countdown no longer ticks each second: every change redrew the band. It now reads "Closes by itself in a minute" and is drawn again only when what it says changes (its state is written only when it changes, not on every 30-second heartbeat).

## [1.10.0] - 2026-10-17

### Fixed
- **Colors you pick show in the desktop app again without saving the script.** Claude desktop 2.42304 keeps only text and buttons in the prompt footer, so the 1-pixel label that carried every repo's colors to the desktop script was dropped. A color picked with `/mod_tint` after the snippet was saved never showed. The label now rides in the band above the prompt, only while `repos.json` has colors the saved snippet lacks. The desktop script finds it inside the app's shadow root, shows the colors at once and hides the band. If the script is not running, the band stays and offers **Update**, which saves the colors into the snippet (**Later** puts it off until the app starts again; the reminder still carries the colors). Where two windows' labels disagree for a moment, the newest wins. Going back to the saved colors shows them again, at once in the window where you change it and within 30 seconds elsewhere. The app replaces the boxes mods draw in about 48 times a second; that never repaints by itself (in a test page, 150 replacements in 3 seconds caused no repaint, as with 1.9.1, also when each new box was filled up to 15 ms late), and a hidden colors band stays hidden when its box is replaced. Found from the app's page code (it keeps an `Svg` above the prompt, drawn as `<img alt>` in an open shadow root). Tested on a mock page; not yet in the real app. Needs the new desktop script once: the band offers **Update**.

### Changed
- The band's script update now reads **An update for your tint mod is ready**, so it is not mistaken for the new colors offer.
- The desktop script always gives windows their shades by its own agreement (1.9.1), never by a label's number, so a window with a label and one without can no longer share a shade.

## [1.9.1] - 2026-10-17

### Fixed
- **Windows of one repo get their own shades again in the desktop app.** Claude desktop 2.42304 (installed 2026-10-15) no longer draws the mod's 1-pixel label in the footer, so the desktop script could not read a window's number. Until 1.9.0 the title's number (`🔮3️⃣`) stood in, and 1.9.0 took it out, so every window got the first shade. The windows now agree on numbers among themselves, the way the mod does: each app window keeps its open windows' numbers in the app's local storage, a window keeps its number while open, and a new one takes the lowest free number. It works in split view and across separate app windows. Where the label is drawn, its number still wins. Tested in Claude desktop 2.42304. Needs the new desktop script once: the band offers **Update**.

## [1.9.0] - 2026-10-16

### Changed
- **Titles are the repo's emoji, then "Project · topic", with no window number.** The number in a title was the lowest free slot when the window started, then frozen: on 2026-10-16 four different sessions were named `🔮1️⃣ …`. A title lasts, a number does not, so the number now lives only where it is live: the terminal strip, the desktop ring's shade and the live label. Claude's rename note asks for `🧪 Project · topic` (2 to 4 words, no status words, no dates). Titles in the old form (`🧪1️⃣ Topic`, `🧪12 Topic`) are rewritten without the number. The older `🟦🍉1️⃣ │ Topic` form is no longer recognised.
- **A title that already has an emoji keeps it.** A session that starts another one can name it at birth: 💬 a side chat, 🔧 a helper, a project's emoji for a work room. Tint cannot tell which session started which, so it only fills titles that have no emoji. It still replaces its own marks: a color square from before an emoji was picked, and any emoji the repo had before (kept as `pastIcons` in `repos.json`, through `/mod_tint reset` too). Flags and skin tones count as marks.
- **Work rooms get a title mark too.** The rename note only came on your own 2nd, 7th, 12th… prompt, and a work room is driven by its parent's messages, so 25 of 30 work rooms never got one. A title with no emoji is now asked about once on any prompt.
- **The desktop app shows titles as they are.** The sidebar and each window's top bar used to drop a title's leading emoji, which would have hidden 💬 and 🔧. The desktop script no longer learns repo colors from sidebar titles either: the live labels have carried every repo's look since 1.7.0. Needs the new desktop script once: the band offers **Update**.
- **`/mod_tint icon` takes one emoji, never 💬 or 🔧.** Any other text used to be saved and then led every title.

### Fixed
- **No more full desktop repaint every 0.4 s while Claude writes.** The desktop script watched the whole page, streamed text included, and each repaint walked every text node in the conversation. It now ignores changes inside the conversation and measures each window before it paints. In a test page, 2 seconds of streamed text caused 5 repaints with 1.8.1 and none now. A failed repaint no longer leaves a second copy running after the next **Run**.
- **An unreadable `repos.json` can no longer wipe every repo's emoji and color.** A file that did not parse read as empty, and the next save wrote back one repo. Now the change is refused with a message, and saves are written whole (a temporary file, then renamed).
- **Two windows of one repo starting at the same moment no longer share a number.** Each claim is written at once and checked again; the earlier claim keeps the number, and the heartbeat checks once more.
- **Crashed or force-quit windows are cleaned up** after a day, like ended ones.
- **A cheaper heartbeat.** Every 30 seconds each desktop window ran `ps`, read the app's 100 KB settings file and tint's own script, and read `repos.json` twice. Now the script is read once, the settings file only when it changes, and `ps` every 10 minutes. A second session start no longer doubles the clocks.
- **Updates and the version check can no longer hang.** `claude plugin update` and the marketplace refresh have time limits, and the GitHub version check gives up after 10 seconds.

## [1.8.1] - 2026-10-12

### Fixed
- **The band comes back after `/reload-plugins`.** On 2026-10-12 tint 1.8.0 was installed and loaded with `/reload-plugins`, but the band offering the desktop update never showed in the open window. Everything the band needs (and its timers) started only when a session starts. Now, if a loaded copy of tint has not started, it starts on your next message, on `/mod_tint`, or when the desktop app attaches. When the desktop attaches, the band also shows at once instead of up to 30 seconds later.
- **Installing the desktop colors no longer fails at the quit question.** While any Claude session is working (always the one where you typed the command), the desktop app asks *Claude is still working… Quit anyway / Wait for Claude / Cancel*. The installer gave up after 60 seconds and saved nothing, quietly. Now the reply, the band and the Terminal window all say to click **Quit anyway**. Terminal shows a waiting line every 15 seconds and waits up to 10 minutes. If Claude never quits, it says **❌ NOT installed** and that nothing changed. The reply no longer starts with ✅ before anything is installed.

## [1.8.0] - 2026-10-12

### Fixed
- **The reminder no longer gives up after one minute.** After each app start the band shows how to turn the colors on, and it closes by itself after 60 seconds. Closing used to count as done for the whole app start. On 2026-10-12 the app restarted at 1 AM, the reminder ran out with nobody there, and the colors stayed off all morning without a word. Now the countdown only hides it: it comes back every 10 minutes, in every window, until you click **✅ Done**.

### Added
- **✅ Done** on the reminder: click it once the colors are on. It holds until the app starts again.

### Changed
- **Running the snippet again keeps the colors on.** A second **Run** used to turn them off, an easy trap when you are not sure it ran. Now it repaints from scratch. To turn the colors off, reload the app. Needs the new desktop script once: the band offers **Update**.

## [1.7.4] - 2026-10-09

### Fixed
- **A window no longer gets stuck narrow.** To even the ring's gap on both sides, the desktop script set a width limit on the boxes around a window. After a resize, or a side browser or side chat opening and closing, that limit could go stale and keep the window from growing back. The script now never changes a box's size; it only paints. The ring's right gap can be a little smaller than the left. Needs the new desktop script once: the band offers **Update**.

## [1.7.3] - 2026-10-09

### Fixed
- **No more double or overflowing rings after resizing or opening and closing windows.** Each repaint draws a window's ring on its slot (the first box around it with room to spare). After a resize, the slot can be a different box, and the old one kept its ring and its width limit when it was still used for something else, so rings doubled up or ran past the window's edge. Each repaint now removes rings and width limits that are not part of the current layout. Needs the new desktop script once: the band offers **Update**.
- **`/mod_tint update` right after a release** no longer says tint is up to date: it refreshes the local copy of tint's marketplace first.

## [1.7.2] - 2026-10-09

### Fixed
- **No more empty gray box above the message box.** The desktop app wraps anything a mod draws above the prompt in a padded card, so the 1-pixel colors label (1.7.0) showed as an empty box. The label now sits in the footer beside the mode labels, where the app adds no card and a question card cannot hide it.

### Changed
- **README:** a second app window (its own red, yellow and green buttons) runs the desktop script on its own: press **⌥⌘I** in that window and run **tint** there too.

## [1.7.1] - 2026-10-09

### Fixed
- **A new window gets its colors even with the sidebar hidden.** The desktop script learned each window's repo and emoji only from its row in the sidebar, so a window opened while the sidebar was hidden stayed uncolored (only its title changed). The 1-pixel label above each message box now also names the window's own repo and number, and the script reads it first.

## [1.7.0] - 2026-10-09

### Added
- **Colors you choose show in the whole desktop app right away.** The desktop script only knew each repo's emoji (it reads it from the sidebar and measures its color), and the color list saved with it never changed, so a chosen color (for example *make it lighter*) never reached the ring, the tint or the sidebar. Now tint draws a 1-pixel picture above the message box whose label holds every repo's chosen color, and the script reads it on each repaint. No reinstall when you change a color later. This needs the new desktop script once: the band offers **Update** (Claude closes and opens again).

### Changed
- **A much shorter README.** Install, color the app, and "just say it": `/mod_tint` plus your own words. The command table is gone from the README (`/mod_tint help` still lists it); the desktop details, privacy and uninstall are folded away.

## [1.6.1] - 2026-10-09

### Changed
- **New versions show the same day.** tint asks GitHub for its newest version every 6 hours instead of once a day, so the update band no longer lags up to a day behind a release.
- **A friendlier hint after `/mod_tint`.** The typeahead showed a long list of codes (`name <text> | color <#hex> | …`). It now says *say it your way*, with three examples, since Claude works out what you mean anyway.

### Fixed
- **The install's Terminal window closes by itself.** After **Color the app**, Terminal kept a finished window open with `[Process completed]`, which looked like something was still running or wrong. On success it now says *All done* and closes a few seconds later; on a problem it stays open with the message and says it is safe to close.
- When Claude names or hides one window, its answer no longer says "Other windows of the repository follow"; that line is only for repo-wide changes (emoji, color, border, pattern, undo).

## [1.6.0] - 2026-10-09

### Changed
- **Say it your way; Claude asks.** `/mod_tint` alone, a lone emoji, a typo or plain words (`/mod_tint go back`, `/mod_tint make it green`) no longer guess. Claude works out what you most likely mean and asks with a few choices (AskUserQuestion), your likely answer first. Clear commands (`icon 🧪`, `color teal`, `name Backend`...) still apply at once. Before, `/mod_tint 🧪` named the window "🧪", which nobody meant.
- **Repick lets you choose.** It used to ask a small background model for one emoji from the repo's name, file names and the first lines of its README, then apply it unseen. A placeholder README gave it almost nothing (one repo got 🧭 because it has a `MAP.md`). Now Claude in your window looks at what the repo is really for and offers 3 different emoji, plus keeping the current one.
- `/mod_tint help` shows the command list (`/mod_tint` alone now asks you).

### Added
- **`/mod_tint undo`**: back to the emoji and color before the last change; again to swap back. The earlier look is saved in `repos.json` as `previous`.
- **A tool for Claude, `mcp__tint__set`**, so it applies what you chose (emoji, color, window name, hide, titles, border, pattern, undo) without touching tint's files.

## [1.5.1] - 2026-10-09

### Fixed
- **Desktop app: no more auto-update steps that can't work.** The desktop app has no Marketplaces tab and no auto-update switch (only an **Update** button on the plugin's page). Its band now offers **Update now** alone; the terminal keeps **Enable auto-update**.
- **Update now without a `claude` command** (the desktop app alone doesn't add one) now says to type `/plugin`, choose **Tint**, then click **Update**.

### Changed
- **README:** install steps for the desktop app (Settings → Plugins → **+ Add** → **Add marketplace**) and for the Terminal (3 commands, one copy box each), and a table for updates in each.

## [1.5.0] - 2026-10-09

### Added
- **Know when a new version is out.** A marketplace someone adds never auto-updates unless they turn it on, and its owner can't do it for them. So once a day tint asks GitHub for its newest version (one small request). When it is newer and auto-update is off, the band ends with **✨ New version x.y.z** and two buttons: **Update now** and **Enable auto-update**. In the desktop app it rides along with the 2-step reminder and closes with it; on its own it counts down 60 seconds too, and comes back next session until you update.
- **`/mod_tint update`**: the same as `claude plugin update tint@claude-code-tint-mod`; then type `/reload-plugins`.
- **Enable auto-update** copies `/plugin` and shows the 3 steps (paste, **Marketplaces**, **claude-code-tint-mod** → **Enable auto-update**), pausing the countdown until **Done**. tint never changes your settings itself.

### Changed
- **README rewritten:** a 3-step "Get started" with a picture of the band and what to expect after every app start, a "Stay up to date" section with pictures, one commands table, and the details folded away.

## [1.4.0] - 2026-10-09

### Added
- **One click to color the whole desktop app.** In the desktop app, a band above the message box asks "Color the whole app too?". **Color the app** runs the same install as `/mod_tint desktop go` (Developer Mode included); **No thanks** keeps the band away in every window, and `/mod_tint desktop` still works any time.
- **A reminder after each app start.** Restarting the app turns the colors off, so the band shows the 2 steps to turn them on (⌥⌘I, then right-click `tint` → Run). It closes by itself after 60 seconds, counted from when you first see it, in every window until the app starts again.
- **A band worth looking at.** A bold border and a strip of colors flow together with the words to press, in colors that read well in dark mode. On the reminder, the strip is the countdown.
- **Easy to find and share.** The band names the mod as a link to its page, and **💌 Share tint** copies a short message with the link.

### Changed
- **Desktop updates are a band, not a one-time notice.** When the saved snippet is an older script, the band offers **Update** or **Later** (Later waits for the next version).

## [1.3.2] - 2026-10-09

### Fixed
- **A window in "No folder" turned purple (or another plain color).** Its thread title still started with a color square from an older version (`🟪1️⃣ …`), and the desktop tint used that square as the window's color. Old color squares now give no color, the same way they were already skipped when learning a repo's emoji. Run `/mod_tint desktop go` to install the fixed script.

## [1.3.1] - 2026-10-09

### Fixed
- **A repository whose folder name differs from its shown name stayed grey** (a `BAM_Knowledge` folder shown as `BAM-Knowledge`): its sidebar name had no color or emoji, and its threads got no hover tint. Names are now compared ignoring case, spaces, `-` and `_`. Run `/mod_tint desktop go` to install the fixed script.

## [1.3.0] - 2026-10-09

### Changed
- **Install in one go, no pasting.** `/mod_tint desktop` now only says what will happen. `/mod_tint desktop go` opens Terminal and runs the install there (Claude quits and comes back). `/mod_tint desktop line` copies the Terminal line to run yourself, as before.
- **Developer Mode included.** If it is off, the install turns it on, the same way the app's menu item does. The Developer Mode menu step is gone from the install.
- **One command to remember.** Once the tint is installed and current, `/mod_tint desktop` shows how to turn the colors on after an app start, in plain words. (The app always opens DevTools as its own window, so it cannot be docked smaller.)

### Fixed
- With Developer Mode off, the old answer put the Developer Mode step last, so it was easy to skip the Terminal line (found in a first-time-user test).
- The README now says how to turn Developer Mode off: the app has no menu item for it.

## [1.2.0] - 2026-10-09

### Added
- **`/mod_tint desktop` installs the desktop tint for you.** It copies one Terminal line. Pasted in Terminal, it quits Claude, backs up the app's settings, saves the script as the DevTools snippet `tint`, sets DevTools to open on Snippets, and opens Claude again. Then: ⌥⌘I → right-click `tint` → Run. No copying the script, no creating a snippet. Nothing keeps running afterwards.
- **Update notice:** in the desktop app, Claude Code says once when the saved snippet is older than the mod's script. Repo colors alone never count, since the script learns them.

### Changed
- `/mod_tint css` stays, for installing by hand; its answer points to `/mod_tint desktop`.

## [1.1.1] - 2026-10-09

### Fixed
- **Run the snippet from Sources → Snippets** (right-click `tint` → Run). The ⌘P → `!tint` shortcut from 1.1.0 does not reach DevTools in the desktop app. Tested in the app: the snippet stays saved across app restarts.

## [1.1.0] - 2026-10-09

### Added
- **The desktop tint learns new repositories by itself.** It reads the repository names in the app's sidebar and the emoji their threads start with, and measures that emoji's color the same way the mod does. A new repository gets its color without copying the script again. Colors saved in `repos.json` still win when present.

### Changed
- **Save once, run in four keys.** `/mod_tint css` and the README now set the script up as a DevTools snippet named `tint`. After each app start: ⌥⌘I, ⌘P, `!tint`, Enter. The desktop app can't run it by itself: it refuses to start with debugging switches and its code is sealed.

## [1.0.2] - 2026-10-09

### Fixed
- **The first emoji is now picked in the desktop app.** The desktop app runs Claude Code sessions through the SDK, which reports no person at the prompt when a session starts, so the automatic pick never ran there and windows kept a plain color square. A repository without an identity now gets one on your first message in any session that is drawn somewhere (desktop app, terminal, editor). Scripted `claude -p` runs still never pick.

## [1.0.1] - 2026-10-09

### Changed
- **Clearer help:** `/mod_tint` now shows three short tables (this window, every window of this repository, desktop app) instead of a block of text.
- **Simpler install, clearer desktop guide:** installing is three lines typed in Claude Code. The optional desktop tint now explains the one-time Developer Mode switch (Help → Troubleshooting → Enable Developer Mode…), pasting the script, troubleshooting, updating and uninstalling.

## [1.0.0] - 2026-10-09

First public release.

### Added
- **One identity per repository:** an emoji that says what the repository is (picked once by Claude Haiku from its name and README) and a color measured from that emoji on your Mac. Every window of a repository gets a number: `🧪1️⃣`, `🧪2️⃣` …
- **Titles that stay on topic:** on the desktop app, a short hidden note asks Claude to rename the window when its main topic changes (`/mod_tint titles off` to stop it).
- **Terminal strip:** a patterned strip in the repository's color above the prompt.
- **Whole-app tint for the Claude desktop app:** `/mod_tint css` copies a script for the app's DevTools console. It rings the window you are typing in, tints each window in its repository's color (shaded by window number), colors repository names, shows threads by number only, replaces the grey sidebar highlight with the window's color, colors the loading dots and Claude's mark, and redraws when windows change size. Light and dark mode.
- **Layout scan:** `/mod_tint css scan` copies a look-only report, for when an app update breaks the tint.
- **Commands:** `/mod_tint name`, `color`, `icon`, `repick`, `pattern`, `frame`, `titles`, `css`, `off`, `on`, `reset`.

### Notes
- The border around your own messages is off by default (`/mod_tint frame on`).
- Choices live in `~/.claude/window-tint/`.
