# Migration

## 1.x to 2.0.0

The keys now go where the browser would send them, before a hotkey gets them. The API is unchanged
(it only grew), but these defaults changed:

* **Escape in a text field** goes to the field first; a hotkey fires afterwards, only if the field did
  not use the key (`preventDefault()` or stopping the propagation). A search field holding a text keeps
  its Escape to clear itself. Grab the hotkey with `{inInput: true}` to win over the field as before.
  See [Escape in a text field](hotkeys.md#escape-in-a-text-field).
* **Enter and Space on a focused control** belong to it: Enter and Space press a focused button or
  `summary`, Enter follows a focused link, Space ticks a focused checkbox or radio. `{inInput: true}`
  takes the key over. If your toolbar buttons should not keep the focus after a mouse click, see the
  [tip](hotkeys.md#method-grab).
* **Modal mode** (the new [`modal`](options.md#modal) option): while a `<dialog>` opened by
  `showModal()` or an `[aria-modal=true]` element is visible, only the hotkeys within it fire. Set
  `{modal: null}` for the old behaviour.
* **A scoped hotkey beats a scope-less one** on the same combination, whatever the order of grabbing
  (it used to be the most recently grabbed or enabled one). See [Which hotkey wins](hotkeys.md#which-hotkey-wins).
* A `contenteditable` is detected by `isContentEditable`, so an inherited editability and
  `contenteditable="plaintext-only"` count as typing too.

New: [`wh.suspend()`](hotkeys.md#method-suspend) silences the hotkeys until released, without
touching their enabled state or order - replace any hand-written "disable everything, enable it back"
code with it.

## 0.9.0 to 1.0.0

Two defaults changed:

* `F1` opens a modal dialog instead of an `alert`. Set `{help: "alert"}` to get the old behaviour back.
* A hotkey linked to a **hidden** element (`display: none`, `[hidden]`, `[inert]`) no longer fires; the next hotkey sharing the combination is tried instead.

And the API grew a `helpKey`/`hintKey`/remapping layer, plus a cleanup of a few methods added along the way that never shipped in a release:

| Old | New |
|-----|-----|
| `<script src="...?register">` | `<script data-register>` |
| `grab(hotkey, action)` | `grab(hotkey, hint, action)` - `hint` is now a mandatory 2nd parameter |
| `{selector, selectorGroup, selectorAction}` | `{attribute, groupAttribute, actionAttribute}` |
| `grabF1: false` | `helpKey: null` |
| `grabF1: true` (default) | `helpKey: 'F1'` (default) |
| `hintKey: null` (default) | `hintKey: 'F2'` (default) |
| `showHelp()` / `hideHelp()` | `toggleHelp(true)` / `toggleHelp(false)` |
| `showHints()` / `hideHints()` | `toggleHints(true)` / `toggleHints(false)` |
| `wh.getRemapping()` | `wh.remapping()` |
| `wh.applyRemapping(map)` | `wh.remapping(map)` |
| `wh.persistRemapping(storageKey)` | `{remap: storageKey}` constructor option |
| `hotkey.allowInInput()` | `grab(hotkey, hint, action, {inInput: true})` (or `{scope, inInput: true}`) |
| `hotkey.getClue()` | `hotkey.clue` |
| `hotkey.getCombination()` | `hotkey.combination` |
| `hotkey.getText()` | `hotkey.text` |
| `wh.insertCss(...)` | removed (was only ever needed internally by `list()`) |
| `wh.list(query, currentSelector, changeFn, handleUpDown)` | `wh.list(query, {current, onChange, upDown})` |
| `list.setQuery(q)` | `wh.list(q)` |
| `list.setCurrentSelector(s)` | `wh.list(query, {current: s})` |
| `list.setChangeFn(fn)` | `wh.list(query, {onChange: fn})` |
| `list.setCallback(fn)` | `wh.list(query, {onChanged: fn})` |
| `list.setWrap(bool)` | `wh.list(query, {wrap: bool})` |
| `list.setScroll(bool)` | `wh.list(query, {scroll: bool})` |
| `list.handleUpDown()` | `wh.list(query, {upDown: true})` |
| `list.handleHomeEnd()` | `wh.list(query, {homeEnd: true})` |
| `list.handleTypeahead(ms)` | `wh.list(query, {typeahead: ms})` |
| `list.getCurrent()` / `list.setCurrent(el)` | `list.current` getter/setter |

## Migrate from 0.7 to 0.8

```
KEY\.N(\d), "Digit\L$1",
KEY\.([A-Z]\w+), "\L$1",
KEY\.([A-Z]), "\L$1"
wh\.press\( wh.grab(
wh\.pressAlt\(" wh.grab("Alt+
removed get_info_pairs()
```
