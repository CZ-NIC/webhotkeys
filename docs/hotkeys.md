# Hotkeys

## Method `grab`
*return [Hotkey](elements-groups.md#hotkey-object)*

Start listening to a hotkey. Specify hint and callback to be triggered on hit. Returns a
[`Hotkey`](elements-groups.md#hotkey-object) object. It accepts following parameters:

* `hotkey` (`string`)
    Key combination to be grabbed. Either use any `code` value https://developer.mozilla.org/en-US/docs/Web/API/UI_Events/Keyboard_event_code_values of the event:

    ```javascript
    wh.grab("Digit1", "Hint", () => alert("Digit1 key (whatever keyboard layout) hit"))
    wh.grab("Alt+ArrowDown", "Hint", () => alert("Alt+ArrowDown hit"))
    wh.grab("KeyF", "Hint", () => alert("Litter f hit (specified by the `code` property)"))
    ```

    Or use any `key` value
    ```javascript
    wh.grab("1", "Hint", () => alert("Number 1 hit"))
    wh.grab("+", "Hint", () => alert("Plus sign hit"))
    wh.grab("?", "Hint", () => alert("Question mark hit (you don't have to mention shift in the hotkey)"))
    wh.grab("Alt++", "Hint", () => alert("Plus sign with the Alt hit"))
    wh.grab("f", "Hint", () => alert("Letter f hit (specified by the `key` property)"))
    ```

    If you define both `code` and `key`, the `code` takes precedence, and then the last one defined takes precedence.

    Handling conflicts: If multiple hotkeys share a combination, only one of them is executed (unless it returns `false`, in which case the next one is tried). We skip hotkeys that are not in the correct scope or whose underlying element is disabled or hidden. Use [`getConflicts`](debugging.md#method-getconflicts) or the [`warnConflicts`](options.md#warnconflicts) option to spot the duplicates. See [Which hotkey wins](#which-hotkey-wins) for the order they are tried in.

    Possible modifiers are: `Alt`, `Shift`, `Ctrl` (`Control`), `Meta` (`Cmd`) and `Mod`.

    `Mod` is the "the usual one" modifier – it becomes `Meta` (⌘) on a Mac and `Ctrl` anywhere else, so a single definition fits every platform:

    ```javascript
    wh.grab("Mod+s", "Save", save) // Ctrl+s on Linux/Windows, Cmd+s on a Mac
    ```

    On a Mac, the hints are rendered with the Apple symbols (`⌘⇧k`). Set the `mac` option to `false` (or `true`) to override the autodetection.

    These friendlier spellings are accepted too: `Return` (= `Enter`), `Esc`, `Del`, `Ins`, `Up`, `Down`, `Left`, `Right`, `PgUp`, `PgDown`.

    **Sequences.** Separate the combinations by a space and the hotkey only fires when they are typed one after another (within `sequenceTimeout`, one second by default). The prefix key is swallowed while the sequence is pending, so it does not leak to the page.

    ```javascript
    wh.grab("g i", "Go to issues", () => location.assign("/issues"))
    wh.grab("Ctrl+k Ctrl+s", "Keyboard settings", openSettings)
    wh.grab("Shift Shift", "Search everywhere", openSearch) // a lone modifier tapped twice
    ```

    A sequence beats a plain hotkey ending with the same key – `i` still works on its own, `g i` wins when `g` preceded it.

    A plain hotkey starting with the same key as a sequence is held back for `sequenceTimeout`, in case the sequence is what the user is actually typing – grab both `g` and `g i` and pressing `g` alone still fires the plain hotkey, just after that short delay; pressing `g` then `i` fires the sequence instead, with no delay perceptible for `g i` itself.

    **Keyboard layouts.** A multi-character name is a `code` (a physical key, layout independent), a single character is a `key` (the character produced, layout dependent) – see [Keyboard layouts](layouts.md).

    **The numeric keypad** falls back to the main row: a hotkey grabbed as `Digit1` or `Enter` fires from `Numpad1` / `NumpadEnter` as well, unless another hotkey claims the numpad code explicitly.

    **Text-input guard.** We try to determine whether a hotkey should not be triggered - for example, when pressing keys like `a` or `Delete` inside an `<input>` field, which wouldn't make sense. This guards plain letter keys, text-navigation keys (arrows, Home/End, Delete, Backspace) and Enter/Tab while focus is inside a form field or `contenteditable`. Function keys (`F2`, ...) and `Ctrl`/`Alt`/`Meta` combinations are **not** guarded - they still fire inside a text field. `Escape` goes to the field first, see [Escape in a text field](#escape-in-a-text-field).

    **A focused control keeps its keys.** Enter and Space (without Ctrl, Alt, Meta) belong to the focused element the way the browser handles them natively:

    | Focused element | Enter | Space |
    |---|---|---|
    | `button`, `summary`, `input[type=button\|submit\|reset]` | the element | the element |
    | `a[href]` | the element | the hotkey (Space on a link merely scrolls the page) |
    | `input[type=checkbox\|radio]` | the hotkey | the element |

    A focused range input (a slider) keeps Left/Right/Home/End to move its thumb; Up/Down and letters stay hotkeys.

    `{inInput: true}` means "this hotkey wins even over the focused element" - over a text field and over a focused control alike. (For Space it is hardly usable: the hotkey would fire when typing a space into a field as well.)

    Tip: a toolbar whose buttons should not keep the focus after a mouse click (so that Enter goes on triggering the page hotkey instead of pressing the last clicked button again) prevents the focus on `mousedown`: `button.addEventListener("mousedown", e => e.preventDefault())`. The keyboard users reaching the button by Tab still press it by Enter or Space.

    Some special hotkeys like `Ctrl+PageDown` will likely never be passed to the webpage and therefore do not function.
* `hint` (`string`): Text shown in the help dialog and hint badges.
* `action` (`{string|HTMLElement|Function}`): What will happen on hotkey trigger.
     *  If action returns false, hotkey will be treated as non-existent and event will propagate further.
     *  If action is a HTMLElement or its string selector, its click or focus method (form elements) is invoked instead.
* `scope` (`{HTMLElement|string|Function}|{scope, inInput, inHidden, group}`): Scope within the hotkey is allowed to be launched, or an options object.
     *  The scope can be an HTMLElement that the active element is being search under when the hotkey triggers.
     *  The scope can an HTMLElement selector, does not have to exist at the shorcut definition time.
     *  The scope can be a function, resolved at the keystroke time. True means the scope matches. That way, you can implement negative scope.
     *  (Ex: down arrow should work unless there is DialogOverlay in the document root.)
     *  Pass `{scope, inInput: true}` instead to fire the hotkey even while the user is typing into an
        input or a contenteditable (ex: arrow keys navigating a combobox's suggestion list):
        ```javascript
        wh.grab("ArrowDown", "Next suggestion", next, { scope: "#combo", inInput: true })
        ```
     *  `group` adds the hotkey to a named [`HotkeyGroup`](elements-groups.md#hotkeygroup-object), same as passing it through `wh.group(name, [[...]])`:
        ```javascript
        wh.grab("Escape", "Close", close, { group: "Dialog" })
        ```

## Escape in a text field

Escape in a text field or a `contenteditable` (without Ctrl, Alt, Meta) belongs to the field first -
a command palette closing, an inline editor cancelling, a search field clearing itself. The hotkey
gets it as a fallback, once the event has bubbled up to the `window`, provided nobody on the way
called `preventDefault()` or stopped the propagation:

```javascript
wh.grab("Escape", "Close the panel", closePanel)

// A field without an Escape handler: the panel closes.
// A field handling Escape itself (and calling preventDefault/stopPropagation): only the field reacts.
input.addEventListener("keydown", e => {
    if (e.key === "Escape" && suggestions.open) {
        suggestions.close()
        e.preventDefault()
    }
})
```

* A **search field** (`input[type=search]`) holding a text keeps its Escape (the browser clears it
  only after the event, the hotkey would prevent that); the next Escape in the empty field fires the hotkey.
* A field blurring itself in its own handler still lets the hotkey fire afterwards.
* A hotkey grabbed with `{inInput: true}` fires right away, in the capture phase, before the field
  sees the key - it wins over the field's own handler.
* `wh.simulate("Escape")` with the focus in a field runs the fallback immediately.

Mind the consequences: Escape typed in a field fires the hotkey only after the page's own
bubble-phase handlers, and a widget stopping the propagation of every key blocks the global Escape
from within. Grab such a hotkey with `{inInput: true}` if it must win.

Only Escape gets this fallback, because only Escape has no default action in a text field. Enter
inserts a line or submits a form - the hotkey's `preventDefault` would break it - so Enter is left to
the field entirely. (A `<dialog>` closes by Escape natively too; the [modal mode](#modal-windows) keeps
the hotkeys outside the dialog from taking it.)

## Which hotkey wins

Several hotkeys may sit on the same combination. They are tried in this order, until one fires:

1. A longer **sequence** before a plain hotkey (`g i` beats `i`).
2. An explicit numpad hotkey before one reached through the [numpad fallback](#method-grab).
3. A hotkey with a **scope** before a scope-less one - the more specific wins, whatever the order of grabbing.
   An `ArrowDown` of a [list](list.md) scoped to `.list` keeps working while the focus is in the list,
   even though a global `ArrowDown` has been grabbed later. Outside the scope the global one fires.
4. The most **recent** one first. The hotkeys form a stack of layers: open a panel grabbing Escape and its
   Escape wins; disable it and the previous one is back.
    * `enable()` on an already enabled hotkey does not change the order.
    * Enabling a disabled hotkey again, `rebind` (the user remapping in the help dialog included) and
      re-inserting a `[data-hotkey]` element into the DOM move the hotkey to the front.

A hotkey is skipped (and the next one tried) when its action returns `false`, when it is out of its
scope, or when its element is disabled or hidden. So a global hotkey losing to a scoped one on the same
key (ex: the Escape of a focus-less popover over a scoped list) is reached by having the scoped action
return `false`, or by a scope function.

## Modal windows

While a modal window is visible, only the hotkeys **within** it fire; any other key goes to the modal
natively (Escape and Enter close or confirm a `<dialog>` as usual). The [`modal`](options.md#modal)
option is the selector of the modal windows, `dialog:modal, [aria-modal=true]` by default. Add your own:

```javascript
const wh = new WebHotkeys({ modal: "dialog:modal, [aria-modal=true], .my-dialog-backdrop" })
```

A hotkey is within the modal when its element lies within, or its scope does (a scope function cannot
tell, so it counts when the focus is within the modal). A plain callback hotkey without a scope never
fires while a modal is shown. A hidden element matching the selector does not count. `modal: null`
turns the mode off.

## Method `suspend`
*return `function` release*

Silence every hotkey until the returned function is called - ex. while the application shows a dialog
the `modal` selector cannot recognize. Nothing gets disabled: the hotkeys keep their enabled state
(including whatever got enabled or disabled meanwhile) and their [order](#which-hotkey-wins).

```javascript
const release = wh.suspend()
// ...
release()
```

The calls nest - the hotkeys come back with the last pending `release()`, so two independent parts of
the application may suspend the hotkeys without restoring them for each other. Calling `release` twice
does nothing. `wh.suspended` tells whether some suspension is pending.

Pass what keeps working: a group name (resolved at the keystroke time, so the group may be populated
later), a [`HotkeyGroup`](elements-groups.md#hotkeygroup-object), a single hotkey, or a list of them:

```javascript
const release = wh.suspend("Dialog")
const release = wh.suspend([wh.group("Dialog"), closeHotkey])
```

## Method `group`
*return [HotkeyGroup](elements-groups.md#hotkeygroup-object)*

Grab multiple hotkeys at once. Returns a `HotkeyGroup` that you may call methods `enable`, `disable`, `toggle(enable=null)` on.

```javascript
// name, definitions (grab method parameters as a list)
const general = wh.group("General hotkeys", [
    ["n", "Next", () => this.nextFrame()],
    ["p", "Prev", () => this.previousFrame()],
])

general.disable() // disable all hotkeys
general.toggle() // re-enable them
general.toggle(false) // re-disable them
```

Alternatively, you can set the group in the DOM. If not changed by `groupAttribute`), use the `[data-hotkey-group]` attribute either on the element or on any of its ancestors:

```html
<a href="..." data-hotkey="Alt+1" data-hotkey-group="Global shortcuts" title="Go to an example link 1">link 1</a>
<div data-hotkey-group="Global shortcuts">
    <a href="..." data-hotkey="Alt+2" title="Go to an example link 2">link 2</a>
</div>
```

Such group can be accessed via the method `group` too:

```js
wh.group("Global shortcuts").disable()
```
