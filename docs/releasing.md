# Releasing and updates

How a new version reaches people, and how to keep the desktop tint working when the Claude desktop app changes.

## Versions

The version lives in two files and must be the same in both:

- `.claude-plugin/plugin.json` → `version`
- `.claude-plugin/marketplace.json` → `plugins[0].version`

| Change | Bump | Examples |
|---|---|---|
| Something people rely on stops working the old way | **major** (2.0.0) | a command renamed or removed, `~/.claude/window-tint/` data moved |
| New feature, nothing breaks | **minor** (1.1.0) | a new `/mod_tint` option, a new part of the app tinted |
| Fix only | **patch** (1.0.1) | a bug fix, new selectors after a desktop app update |

## Release checklist

1. Work on a branch, never directly on `main`.
2. Add the changes under a new `## [x.y.z] - YYYY-MM-DD` heading in `CHANGELOG.md` (Added, Changed, Removed, Fixed).
3. Bump the version in both files above.
4. Run the checks from a clone of the repository:

   ```
   claude plugin validate .
   claude plugin test .
   node --check desktop/tint.js
   node --check desktop/scan.js
   node tests/page/run.mjs
   python3 -m py_compile helpers/desktop-snippet.py
   ```

   `node tests/page/run.mjs` runs `desktop/tint.js` on mock pages of the app in headless Chromium (the `chrome-headless-shell` that Playwright keeps on your computer; install one with `npx playwright install chromium-headless-shell`). It needs no packages and no server.

   A mock is only what someone believed the app's page to be. When you have a snapshot of the real page (`/mod_tint css scan`, saved as a `.json` file outside the repository or in the ignored `.local/` folder: it holds your session names), also run the script on its redrawn copy:

   ```
   node tests/page/real-page.mjs path/to/scan.json --shot out.png
   node tests/page/real-page.mjs path/to/scan.json --mode light --shot out-light.png
   ```

5. If `desktop/tint.js` changed, try it in the desktop app: light and dark mode, one window, two windows side by side, and opening or closing a side panel. Run it twice to check that the second run repaints cleanly (still on, nothing doubled).
6. Merge to `main`, then tag and publish:

   ```
   git tag v1.0.1
   git push origin main --tags
   gh release create v1.0.1 --title "v1.0.1" --notes-file <(sed -n '/## \[1.0.1\]/,/## \[/p' CHANGELOG.md | sed '$d')
   ```

## How people get the update

```
/plugin marketplace update claude-code-tint-mod
/plugin update tint@claude-code-tint-mod
```

Then restart Claude Code. If `desktop/tint.js` changed, they run `/mod_tint css` again and paste it into the desktop app (and re-save their DevTools snippet, if they keep one).

## When a desktop app update breaks the tint

The tint relies on a few parts of the app's page (listed at the top of `desktop/tint.js`). An app update can rename them. The script notices this by itself: it switches the broken part off, leaves the app's own look there, and shows one line on the page that names what is not drawn (see The self-check in [how-it-works.md](how-it-works.md)).

To repair it:

1. Run `/mod_tint css scan` and paste the scan into the app's DevTools Console. It changes nothing on the page. It copies a snapshot of the page's layout to the clipboard: boxes, classes, colors and style sheets. Conversation text is replaced by "x" letters.
2. Save the snapshot to a file in a gitignored folder (it holds your sidebar titles). `tests/page/replica.mjs` redraws it outside the app, so the script can be run and looked at without the app.
3. Read what the snapshot says under `tint`: `health` names the parts the self-check switched off, and why.
4. Fix `desktop/tint.js`, and add the new layout to a page check in `tests/page/` so the old script fails on it and the new one passes.
5. Check as above and release a **patch** version. Note the app version you tested in the changelog.
