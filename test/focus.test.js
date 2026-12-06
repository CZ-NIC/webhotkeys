// 2.0 keyboard ownership: Escape yielded to a text field with a bubble-phase fallback, Enter/Space
// kept by a focused control, the modal mode, suspend() and the scope specificity rule.
'use strict'

const vm = require('vm')
const fs = require('fs')
const path = require('path')
const assert = require('assert')

const code = fs.readFileSync(path.join(__dirname, '..', process.env.WH_FILE || 'src/WebHotkeys.js'), 'utf8')

class FakeHTMLElement {
    constructor(tagName = "DIV", props = {}) {
        this.tagName = tagName
        this.dataset = {}
        this.title = ""
        this.innerText = ""
        this.clicked = 0
        this.parent = null
        Object.assign(this, props)
    }
    click() { this.clicked++ }
    focus() { sandbox.document.activeElement = this }
    blur() { sandbox.document.activeElement = null }
    getAttribute() { return null }
    closest(selector) {
        for (let el = this; el; el = el.parent) {
            if (el.matches(selector)) {
                return el
            }
        }
        return null
    }
    matches(selector) { return (this.selectors || []).includes(selector) }
    contains(el) {
        for (; el; el = el.parent) {
            if (el === this) {
                return true
            }
        }
        return false
    }
}

const documentListeners = []
const windowListeners = []
let modals = []
const sandbox = {
    document: {
        currentScript: null,
        activeElement: null,
        querySelectorAll: selector => selector === sandbox.document.modalSelector ? modals : [],
        addEventListener: (type, fn, capture) => documentListeners.push({ type, fn, capture }),
        removeEventListener: (type, fn) => {
            const i = documentListeners.findIndex(l => l.fn === fn)
            if (i > -1) { documentListeners.splice(i, 1) }
        },
    },
    window: {
        addEventListener: (type, fn) => windowListeners.push({ type, fn }),
        removeEventListener: (type, fn) => {
            const i = windowListeners.findIndex(l => l.fn === fn)
            if (i > -1) { windowListeners.splice(i, 1) }
        },
    },
    MutationObserver: class { observe() { } disconnect() { } },
    HTMLElement: FakeHTMLElement,
    setTimeout, clearTimeout,
    console,
}
const MODAL = "dialog:modal, [aria-modal=true]"
sandbox.document.modalSelector = MODAL
vm.createContext(sandbox)
vm.runInContext(code + '\nthis.__exports = { WebHotkeys }', sandbox)
const { WebHotkeys } = sandbox.__exports

function test(name, fn) {
    try {
        fn()
        console.log(`ok - ${name}`)
    } catch (e) {
        console.error(`not ok - ${name}`)
        console.error(e)
        process.exitCode = 1
    }
}

const OPTS = { helpKey: null, hintKey: null, observe: false, replaceAccesskeys: false, mac: false, remap: false }
let current = null
const fresh = (extra = {}) => {
    current?.destroy() // a single instance listening at a time
    return current = new WebHotkeys({ ...OPTS, ...extra })
}
const focus = el => { sandbox.document.activeElement = el; return el }
const input = (props = {}) => focus(new FakeHTMLElement("INPUT", { type: "text", value: "", ...props }))

/**
 * A real keydown going the whole way: the capture listeners on the document, then the page's own
 * handlers (`page(e)`, standing for the field and the bubble handlers on the document), then the
 * bubble listeners on the window - unless the propagation got stopped on the way.
 */
function press(key, page = null, extra = {}) {
    const e = {
        key, code: key, defaultPrevented: false, stopped: false, ...extra,
        preventDefault() { this.defaultPrevented = true },
        stopPropagation() { this.stopped = true },
    }
    documentListeners.filter(l => l.type === "keydown" && l.capture).forEach(l => !e.stopped && l.fn(e))
    if (!e.stopped) {
        page?.(e)
    }
    windowListeners.filter(l => l.type === "keydown").forEach(l => !e.stopped && l.fn(e))
    return e
}

//
// Escape in a text field
//

test('Escape outside a field fires the hotkey right away, in the capture phase', () => {
    const wh = fresh()
    const hits = []
    wh.grab("Escape", "Close", () => hits.push("close"))
    focus(null)
    const e = press("Escape", () => hits.push("page"))
    assert.deepStrictEqual(hits, ["close"])
    assert.ok(e.defaultPrevented)
})

test('Escape in a field without a handler reaches the hotkey afterwards', () => {
    const wh = fresh()
    const hits = []
    wh.grab("Escape", "Close", () => hits.push("close"))
    input()
    press("Escape", () => hits.push("field"))
    assert.deepStrictEqual(hits, ["field", "close"])
})

test('a field calling preventDefault keeps its Escape', () => {
    const wh = fresh()
    let fired = 0
    wh.grab("Escape", "Close", () => fired++)
    input()
    press("Escape", e => e.preventDefault())
    assert.strictEqual(fired, 0)
})

test('a field stopping the propagation keeps its Escape', () => {
    const wh = fresh()
    let fired = 0
    wh.grab("Escape", "Close", () => fired++)
    input()
    press("Escape", e => e.stopPropagation())
    assert.strictEqual(fired, 0)
})

test('{inInput: true} wins over the field handler, in the capture phase', () => {
    const wh = fresh()
    const hits = []
    wh.grab("Escape", "Close", () => hits.push("close"), { inInput: true })
    input()
    press("Escape", () => hits.push("field"))
    assert.deepStrictEqual(hits, ["close"])
})

test('the fallback does not repeat an inInput hotkey that declined', () => {
    const wh = fresh()
    const hits = []
    wh.grab("Escape", "Plain", () => hits.push("plain"))
    wh.grab("Escape", "Declining", () => { hits.push("declining"); return false }, { inInput: true })
    input()
    press("Escape")
    assert.deepStrictEqual(hits, ["declining", "plain"])
})

test('a field that blurs itself in its handler still lets the hotkey fire', () => {
    const wh = fresh()
    let fired = 0
    wh.grab("Escape", "Close", () => fired++)
    const field = input()
    press("Escape", () => field.blur())
    assert.strictEqual(fired, 1)
})

test('a search field with text keeps its Escape, an empty one does not', () => {
    const wh = fresh()
    let fired = 0
    wh.grab("Escape", "Close", () => fired++)
    const field = input({ type: "search", value: "query" })
    press("Escape")
    assert.strictEqual(fired, 0, "the browser clears the field after the event")
    field.value = ""
    press("Escape")
    assert.strictEqual(fired, 1)
})

test('a contenteditable yields Escape the same way (isContentEditable, inherited or plaintext-only)', () => {
    const wh = fresh()
    const hits = []
    wh.grab("Escape", "Close", () => hits.push("close"))
    focus(new FakeHTMLElement("P", { isContentEditable: true, contentEditable: "inherit" }))
    press("Escape", () => hits.push("editor"))
    assert.deepStrictEqual(hits, ["editor", "close"])
    // and a plain letter is typing there too
    wh.grab("f", "F", () => hits.push("f"))
    press("f")
    assert.deepStrictEqual(hits, ["editor", "close"])
})

test('simulate("Escape") in a field runs the fallback itself', () => {
    const wh = fresh()
    let fired = 0
    wh.grab("Escape", "Close", () => fired++)
    input()
    assert.strictEqual(wh.simulate("Escape"), true)
    assert.strictEqual(fired, 1)
})

test('Enter in a field is still left to it entirely', () => {
    const wh = fresh()
    let fired = 0
    wh.grab("Enter", "Submit", () => fired++)
    input()
    press("Enter")
    assert.strictEqual(fired, 0)
})

test('onMiss is called once for an Escape no hotkey wanted', () => {
    let missed = 0
    fresh({ onMiss: () => missed++ })
    input()
    press("Escape")
    assert.strictEqual(missed, 1)
})

test('destroy() detaches the bubble listener too', () => {
    const wh = fresh()
    assert.strictEqual(windowListeners.length, 1)
    wh.destroy()
    assert.strictEqual(windowListeners.length, 0)
    current = null
})

//
// Enter and Space on a focused control
//

test('Enter and Space belong to a focused button, a summary and an input button', () => {
    const wh = fresh()
    const hits = []
    wh.grab("Enter", "Enter", () => hits.push("enter"))
    wh.grab("Space", "Space", () => hits.push("space"))
    for (const el of [new FakeHTMLElement("BUTTON"), new FakeHTMLElement("SUMMARY"),
    new FakeHTMLElement("INPUT", { type: "submit" }), new FakeHTMLElement("INPUT", { type: "reset" })]) {
        focus(el)
        press("Enter")
        press(" ", null, { code: "Space" })
    }
    assert.deepStrictEqual(hits, [])
    focus(null)
    press("Enter")
    press(" ", null, { code: "Space" })
    assert.deepStrictEqual(hits, ["enter", "space"])
})

test('a link keeps Enter, Space stays a hotkey', () => {
    const wh = fresh()
    const hits = []
    wh.grab("Enter", "Enter", () => hits.push("enter"))
    wh.grab("Space", "Space", () => hits.push("space"))
    focus(new FakeHTMLElement("A", { href: "https://example.com/" }))
    press("Enter")
    press(" ", null, { code: "Space" })
    assert.deepStrictEqual(hits, ["space"])
    focus(new FakeHTMLElement("A", { href: "" })) // no href, no native Enter
    press("Enter")
    assert.deepStrictEqual(hits, ["space", "enter"])
})

test('a checkbox and a radio keep Space, Enter stays a hotkey', () => {
    const wh = fresh()
    const hits = []
    wh.grab("Enter", "Enter", () => hits.push("enter"))
    wh.grab("Space", "Space", () => hits.push("space"))
    for (const type of ["checkbox", "radio"]) {
        focus(new FakeHTMLElement("INPUT", { type }))
        press("Enter")
        press(" ", null, { code: "Space" })
    }
    assert.deepStrictEqual(hits, ["enter", "enter"])
})

test('inInput takes Enter over from a focused button; a modifier combination is never the button\'s', () => {
    const wh = fresh()
    const hits = []
    wh.grab("Enter", "Enter", () => hits.push("enter"), { inInput: true })
    wh.grab("Ctrl+Enter", "Ctrl+Enter", () => hits.push("ctrl+enter"))
    focus(new FakeHTMLElement("BUTTON"))
    press("Enter")
    press("Enter", null, { ctrlKey: true })
    assert.deepStrictEqual(hits, ["enter", "ctrl+enter"])
})

test('a focused button does not swallow the letters', () => {
    const wh = fresh()
    let fired = 0
    wh.grab("f", "F", () => fired++)
    focus(new FakeHTMLElement("BUTTON"))
    press("f")
    assert.strictEqual(fired, 1)
})

//
// Modal mode
//

const dialog = () => new FakeHTMLElement("DIALOG")
const child = parent => new FakeHTMLElement("BUTTON", { parent })

test('while a modal is visible, only the hotkeys within it fire', () => {
    const wh = fresh()
    const hits = []
    const modal = dialog()
    const inside = child(modal)
    const outside = child(null)
    wh.grab("Alt+a", "Inside", inside)
    wh.grab("Alt+b", "Outside", outside)
    wh.grab("Alt+c", "Callback", () => hits.push("callback"))
    modals = [modal]
    focus(null)
    wh.simulate("Alt+a")
    wh.simulate("Alt+b")
    wh.simulate("Alt+c")
    assert.deepStrictEqual([inside.clicked, outside.clicked, hits.length], [1, 0, 0])
    modals = []
    wh.simulate("Alt+b")
    wh.simulate("Alt+c")
    assert.deepStrictEqual([outside.clicked, hits.length], [1, 1])
})

test('a modal lets Escape go to it, a hotkey outside does not swallow it', () => {
    const wh = fresh()
    let fired = 0
    wh.grab("Escape", "Close the page panel", () => fired++)
    modals = [dialog()]
    focus(null)
    const e = press("Escape")
    modals = []
    assert.strictEqual(fired, 0)
    assert.ok(!e.defaultPrevented, "the dialog closes natively")
})

test('a scoped hotkey counts as within the modal when its scope is', () => {
    const wh = fresh()
    const hits = []
    const modal = dialog()
    const form = new FakeHTMLElement("FORM", { parent: modal, selectors: ["#form"] })
    const page = new FakeHTMLElement("MAIN", { selectors: ["#page"] })
    wh.grab("Enter", "Modal form", () => hits.push("form"), { scope: "#form", inInput: true })
    wh.grab("Enter", "Page", () => hits.push("page"), { scope: "#page", inInput: true })
    wh.grab("Enter", "Element scope", () => hits.push("element"), { scope: form, inInput: true })
    wh.grab("Enter", "Function scope", () => { hits.push("function"); return false }, { scope: () => true, inInput: true })
    modals = [modal]
    focus(new FakeHTMLElement("INPUT", { type: "text", parent: form }))
    wh.simulate("Enter") // most recent first: function (declines), element, ...
    focus(new FakeHTMLElement("INPUT", { type: "text", parent: page }))
    wh.simulate("Enter") // nothing - the focus is outside the modal
    modals = []
    assert.deepStrictEqual(hits, ["function", "element"])
})

test('a hidden modal does not count; modal: null turns the mode off', () => {
    const modal = Object.assign(dialog(), { checkVisibility: () => false })
    modals = [modal]
    let wh = fresh()
    let fired = 0
    wh.grab("Alt+x", "X", () => fired++)
    wh.simulate("Alt+x")
    modals = [dialog()]
    wh = fresh({ modal: null })
    wh.grab("Alt+x", "X", () => fired++)
    wh.simulate("Alt+x")
    modals = []
    assert.strictEqual(fired, 2)
})

test('the prefix of a sequence outside the modal is not swallowed', () => {
    const wh = fresh()
    wh.grab("g i", "Go", () => { })
    modals = [dialog()]
    focus(null)
    const e = press("g")
    modals = []
    assert.ok(!e.defaultPrevented)
})

//
// suspend()
//

test('suspend() silences the hotkeys until release, keeping their state and order', () => {
    const wh = fresh()
    const hits = []
    const first = wh.grab("x", "First", () => hits.push("first"))
    wh.grab("x", "Second", () => hits.push("second"))
    const off = wh.grab("y", "Off", () => hits.push("off")).disable()
    focus(null)
    const release = wh.suspend()
    assert.ok(wh.suspended)
    wh.simulate("x")
    assert.deepStrictEqual(hits, [])
    assert.ok(first.enabled, "nothing is disabled")
    release()
    release() // idempotent
    assert.ok(!wh.suspended)
    wh.simulate("x")
    wh.simulate("y")
    assert.deepStrictEqual(hits, ["second"], "the order is kept, the disabled one stays disabled")
    assert.ok(!off.enabled)
})

test('suspend() nests: the hotkeys come back with the last release', () => {
    const wh = fresh()
    let fired = 0
    wh.grab("x", "X", () => fired++)
    focus(null)
    const outer = wh.suspend()
    const inner = wh.suspend()
    outer()
    wh.simulate("x")
    assert.strictEqual(fired, 0)
    inner()
    wh.simulate("x")
    assert.strictEqual(fired, 1)
})

test('suspend(except) lets the given groups through, resolved at the keystroke time', () => {
    const wh = fresh()
    const hits = []
    const release = wh.suspend("Dialog")
    wh.grab("x", "Page", () => hits.push("page"))
    wh.grab("y", "Dialog", () => hits.push("dialog"), { group: "Dialog" }) // grouped after the suspend
    const single = wh.grab("z", "Single", () => hits.push("single"))
    focus(null)
    wh.simulate("x")
    wh.simulate("y")
    const nested = wh.suspend([wh.group("Dialog"), single])
    wh.simulate("y")
    wh.simulate("z") // let through by the inner call only
    nested()
    release()
    assert.deepStrictEqual(hits, ["dialog", "dialog"])
})

//
// Specificity
//

test('a scoped hotkey beats a later scope-less one on the same key, even after enable()/rebind()', () => {
    const wh = fresh()
    const hits = []
    const list = new FakeHTMLElement("UL", { selectors: [".list"] })
    wh.grab("ArrowDown", "List", () => hits.push("list"), { scope: ".list" })
    const global = wh.grab("ArrowDown", "Global", () => hits.push("global"))
    focus(new FakeHTMLElement("LI", { parent: list }))
    wh.simulate("ArrowDown")
    global.disable().enable()
    wh.simulate("ArrowDown")
    global.rebind("ArrowUp", false).rebind("ArrowDown", false)
    wh.simulate("ArrowDown")
    focus(null)
    wh.simulate("ArrowDown") // outside the scope, the global one wins
    assert.deepStrictEqual(hits, ["list", "list", "list", "global"])
})

test('a scoped hotkey returning false falls through to the global one', () => {
    const wh = fresh()
    const hits = []
    wh.grab("Escape", "Global", () => hits.push("global"))
    wh.grab("Escape", "Scoped", () => { hits.push("scoped"); return false }, { scope: () => true })
    focus(null)
    wh.simulate("Escape")
    assert.deepStrictEqual(hits, ["scoped", "global"])
})

test('a longer sequence still beats a scoped plain hotkey', () => {
    const wh = fresh()
    const hits = []
    wh.grab("g i", "Sequence", () => hits.push("sequence"))
    wh.grab("i", "Scoped", () => hits.push("scoped"), { scope: () => true })
    focus(null)
    wh.simulate("g i")
    assert.deepStrictEqual(hits, ["sequence"])
})

test('an explicit numpad hotkey beats a scoped one reached through the main row', () => {
    const wh = fresh()
    const hits = []
    wh.grab("Digit1", "Scoped main row", () => hits.push("main"), { scope: () => true })
    wh.grab("Numpad1", "Numpad", () => hits.push("numpad"))
    focus(null)
    wh.simulate({ code: "Numpad1", key: "1" })
    assert.deepStrictEqual(hits, ["numpad"])
})

current?.destroy()
