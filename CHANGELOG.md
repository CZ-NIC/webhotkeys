# 2.0.0 (2026-12-06)
feat!: Escape in a text field or a contenteditable goes to the field first. A hotkey fires as a fallback, once the event bubbled to the `window` and nobody called `preventDefault` or stopped the propagation; a search field holding a text keeps its Escape. A hotkey with `{inInput: true}` still wins over the field, in the capture phase.
feat!: Enter and Space belong to a focused control the way the browser handles them: both to a button, a `summary` and an input button, Enter to a link, Space to a checkbox or a radio. Only a hotkey with `{inInput: true}` takes them over.
feat!: modal mode, the `modal` option (default `'dialog:modal, [aria-modal=true]'`, `null` turns it off): while a modal window is visible, only the hotkeys within it fire (their element or scope lies within); any other key goes to the modal natively.
feat!: a hotkey with a scope beats a scope-less one on the same combination, whatever the order of grabbing, enabling or rebinding. The order is now: longer sequence, explicit numpad code, scope, most recent.
feat: `const release = wh.suspend(except)` silences the hotkeys until released, without disabling them, so their state and order are kept. The calls nest; `except` lets groups or hotkeys through. `wh.suspended` tells whether a suspension is pending.
fix: a contenteditable is detected by `isContentEditable` (an inherited editability and `plaintext-only` count as typing too).
fix: a hotkey on a named key whose `key` equals its `code` (`Escape`, `Enter`...) was tried twice when an earlier one returned `false`.
fix: a scope function created in another realm (an iframe) was not recognized as a function.

# 1.1.1 (2026-10-06)
fix: `grid()` lost its place when the focus was on an element inside a cell (a checkbox, a slider): an arrow pressed there jumped to the very first cell. With the default `current: ':focus'`, the cell holding the focus counts as the current one.
fix: a focused range input (slider) keeps Left/Right/Home/End to move its thumb - a grid or any other arrow hotkey used to take them. Up/Down stay hotkeys, so a grid can still leave the cell.

# 1.1.0 (2026-09-16)
feat: `hotkey.displace('Shift')` / `group.displace('Shift')` temporarily moves a hotkey (or a whole group) behind a modifier while a mode of the application needs its bare combination; `displace()` puts it back. Unlike `rebind`, it never enters the user remapping.
feat: `inHidden` option (and `grab(..., {inHidden: true})` / `hotkey.allowHidden`) lets a hotkey fire even when its linked element is hidden - for the elements that are mere affordances of the hotkey, ex. a toolbar that fades out.

# 1.0.0 (2026-09-11)
feat: `wh.grid(rowQuery, cellQuery, options)` - 2D keyboard navigation over a table (Up/Down keep the column and move between rows, Left/Right move within a row, `grid.go(rows, cols)` programmatically). Every call returns its own independent instance, so several tables can coexist on the same page (give each a `scope` so their arrow keys don't collide).
feat: key sequences (`g i`) and double taps (`Shift Shift`).
feat: `Mod+` modifier (Ctrl / Cmd by the platform) and the Apple symbols (⌘⌥⇧⌃) in the hints on a Mac. `Meta` is no longer missing from the clue.
feat: `hintKey` option (default `'F2'`) toggles Vimium-style badges over the grabbed elements
feat: `{scope, inInput, group}` as `grab`'s 4th parameter (`grab(hotkey, hint, action, {scope, inInput: true, group: "Dialog"})`, or a bare scope/selector/function as before) and the `ignore` option control the text-field guard; `Hotkey.allowInput` is a public, settable property. `onTrigger` / `onMiss` callbacks report what fired or didn't.
feat: `[data-hotkey-action]` overrides what happens with the element (`click`, `focus`, `toggle`, `none`). The default is picked from the element itself: a text field is focused, a checkbox/radio/submit/button/file input clicked, a `<details>` toggled (clicking it would do nothing - the native toggle sits on the `<summary>`), and a radio also takes the focus, so the arrows may go on choosing within its group.
feat: numpad falls back to the main row (`Numpad1` -> `Digit1`), friendly spellings (`Return`, `Esc`, `Up`...).
feat: several lists can coexist on one page.
feat: npm package ships an ESM entry point and TypeScript definitions, minified build `WebHotkeys.min.js` with an SRI hash in the README snippet
fix: the scope and the text-field guard now pierce the shadow DOM.
fix: a focused radio, submit button, range or color input used to count as a typing context and swallow every plain letter hotkey; only the real text fields do now.
fix: a hotkey linked to a hidden element (`display:none`, `[hidden]`, `[inert]`) no longer swallows the combination.
fix: `simulate({code: "Digit1"})` (an event without the `key` property) threw; `simulate()` now also fills in the missing `key`/`code` for named keys (arrows, `Home`/`End`, `Enter`, `Escape`...) and for `KeyF`/`Digit1`-style codes, so a simulated keystroke is blocked by the text-field guard the same way a real one is.

# 0.9.7 (2026-08-08)
feat: installable from npm (`npm install webhotkeys`), usable via `require`/`import`. The classic `<script>` tag usage is unaffected.

# 0.9.6 (2026-08-08)
fix: a hotkey group named "constructor" (or any other name colliding with an inherited Object property, e.g. "__proto__") crashed or corrupted the internal group registry. `_hotkeys`/`_groups` now use `Object.create(null)`.

# 0.9.5 (2026-07-19)
fix: disabling an already disabled hotkey spliced the last foreign hotkey sharing the combination out of the registry.

# 0.9.4 (2025-05-27)
License set to LGPL.
