# @jsweb/ui

## Introduction

`@jsweb/ui` is a lightweight, fast, and flexible frontend micro-framework written in TypeScript with **zero runtime dependencies**. It combines the modern fine-grained reactivity of Vue 3 (Composition API) with the simplicity of declarative HTML attributes inspired by Alpine.js.

### Architectural Pillars

- **No Virtual DOM**: Uses fine-grained reactivity powered by `Proxy` to apply updates directly to real DOM nodes.
- **Dual Distribution**:
  - **Standalone**: Single bundle (UMD) for direct inclusion via `<script src="...">`.
  - **Module**: ESM package with named exports and full Tree-Shaking support.
- **Hybrid Context**: Define component state using plain object literals (POJOs) or TypeScript classes extending `Scope`.
- **Template Engine**: Declarative custom HTML attributes (`ui:*` for directives and `ui@*` for events, with concise `:` and `@` shorthands).
  - Full support for chained **event modifiers** (`.prevent`, `.stop`, `.self`, `.outside`).

## Installation

### npm

```bash
npm i @jsweb/ui
```

### CDN

```html
<script src="https://unpkg.com/@jsweb/ui"></script>
```

## Available Directives

The framework uses custom HTML attributes for declarative templates, supporting both the full prefix (`ui:`, `ui@`) and the shorthand syntax (`:`, `@`). The only exception is the static marker `ui-cloak`, which uses a hyphen and has no shorthand.

| Directive    | Shorthand  | Description                                                                         | Example                                    |
| :----------- | :--------- | :---------------------------------------------------------------------------------- | :----------------------------------------- |
| `ui:scope`   | `:scope`   | Defines the local state/context object for the element and its descendants.         | `<div :scope="{ count: 0 }">`              |
| `ui:text`    | `:text`    | Synchronizes `textContent` with a variable or expression.                           | `<span :text="count"></span>`              |
| `ui:bind`    | `:bind`    | Two-way data binding for inputs, checkboxes, radios, selects, and textareas.        | `<input :bind="name">`                     |
| `ui:if`      | `:if`      | Conditional DOM rendering (using a Comment node placeholder).                       | `<div :if="count > 0">`                    |
| `ui:for`     | `:for`     | Renders lists with `in` or `of` syntax, exposing `$index` and `$key`.               | `<li :for="item of items">`                |
| `ui:key`     | `:key`     | Unique identifier for efficient list reconciliation and DOM node recycling.         | `<li :for="item of items" :key="item.id">` |
| `ui:class`   | `:class`   | Reactive CSS class binding (supports String, Array, or boolean Object).             | `<div :class="{ active: isActive }">`      |
| `ui:style`   | `:style`   | Reactive inline style binding (accepts a key/value object of CSS properties).       | `<div :style="{ color: textColor }">`      |
| `ui:ref`     | `:ref`     | Registers HTML elements in a native `Map` accessible via `$refs`.                   | `<input :ref="myInput">`                   |
| `ui-cloak`   | —          | Hides the element via CSS until parsing completes, then removes the attribute.      | `<div ui-cloak>`                           |
| `ui:[attr]`  | `:[attr]`  | Native HTML attribute binding (removes when falsy, sets empty attribute on `true`). | `<button :disabled="count > 10">`          |
| `ui@[event]` | `@[event]` | Listens to native or custom DOM events (with modifier support).                     | `<button @click.prevent="save">`           |

### Event Modifiers

You can chain modifiers directly onto the event syntax (`@event.modifier` or `ui@event.modifier`):

- **`.prevent`**: Calls `$event.preventDefault()`.
- **`.stop`**: Calls `$event.stopPropagation()`.
- **`.self`**: Fires the handler only when the event originated directly on the element itself (`$event.target === el`).
- **`.outside`**: Fires when the event occurs outside the element (ideal for closing menus, modals, and dropdowns). Manages the `document` listener with automatic cleanup when the element is disconnected.

### Context Variables & Helpers

Inside template expressions, the framework exposes contextual variables and methods:

- **`$refs`**: Native `Map` containing element references registered via `ui:ref` / `:ref`. For single elements, returns the element directly (`this.$refs.get('name')`). Inside keyed `ui:for` loops, returns a nested `Map` indexed by item key (`this.$refs.get('name').get($key)`).
- **`$emit(eventName, detail?)`**: Helper injected into every scope to dispatch native `CustomEvent`s (`bubbles: true`, `composed: true`), simplifying communication with ancestor elements (`@custom-event="handle"`).
- **`$event`**: Native event object available inside event handler expressions (`@click="handle($event)"`). When referencing a function directly (`@click="handle"`), `$event` is passed automatically as the first argument.
- **`$index`**: Zero-based numeric index of the current iteration inside a `ui:for` / `:for` scope.

### Behavioral Details

#### Two-Way Data Binding (`ui:bind` / `:bind`)

Automatically adapts to the bound form element type:

- **`input[type="checkbox"]`**: Synchronizes the boolean `checked` property and updates on the `change` event.
- **`input[type="radio"]`**: Marks the radio as checked when `el.value === String(value)` and updates on the `change` event.
- **`<select>`**: Synchronizes the selected `value` and listens to the `change` event.
- **`<input>` (text, number, color, date, etc.) and `<textarea>`**: Synchronizes `value` and updates in real time on the `input` event.

#### Dynamic Classes (`ui:class` / `:class`)

Updates reactive classes while preserving static classes already defined on the element:

- **Object**: `:class="{ active: isActive, 'has-error': error }"`
- **Array**: `:class="['badge', isActive && 'badge-success']"`
- **String**: `:class="currentClass"`

#### Smart List Reconciliation (`ui:for` / `:for` and `ui:key` / `:key`)

```html
<ul>
  <li :for="item of items" :key="item.id">
    <span :text="$index"></span>: <strong :text="item.title"></strong>
  </li>
</ul>
```

When reactive arrays change, the engine tracks nodes by `:key` (falling back to index) and recycles existing DOM instances, avoiding unnecessary reflows and preserving focus/interaction state. Array mutators (`push`, `pop`, `splice`, `sort`, `reverse`, etc.) are batched so dependent effects run only once against the final array state.

#### Element References (`ui:ref` / `:ref` and `$refs`)

The `ui:ref` / `:ref` directive indexes an element directly into a `Map` accessible via `this.$refs` in methods or `$refs` in templates:

1. **Single Element**:

   ```html
   <input type="text" :ref="searchBox" />
   <button @click="$refs.get('searchBox').focus()">Focus</button>
   ```

   Inside component code:

   ```javascript
   this.$refs.get('searchBox').focus()
   ```

2. **Inside Lists (`ui:for` with `:key`)**:
   When used inside a keyed loop, the framework automatically creates a nested `Map` indexing each element by its item key:

   ```html
   <ul>
     <li :for="user of users" :key="user.id">
       <input type="text" :value="user.name" :ref="userInput" />
     </li>
   </ul>
   ```

   To retrieve the element for a specific item:

   ```javascript
   const input = this.$refs.get('userInput').get(user.id)
   input?.focus()
   ```

3. **Automatic Cleanup**:
   When a referenced element leaves the DOM (for example, when a list item or parent scope is cleaned up), it is automatically unregistered from `$refs`, preventing memory leaks and dangling node references.

#### Initial Cloaking (`ui-cloak`)

Use `ui-cloak` to prevent a flash of unprocessed content (FOUC) before mounting. The framework does **not** inject CSS—add this rule to your stylesheet:

```css
[ui-cloak] {
  display: none !important;
}
```

`ui-cloak` is a static marker: it works purely by attribute presence, takes no expression, and has **no shorthand**. The attribute is removed automatically after the element's subtree is parsed, so content appears fully initialized. It also composes cleanly with `:scope`, `:if`, and `:for` (each cloned list item is uncloaked after its own parsing).

## Usage Examples

### HTML (Standalone CDN)

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>JS Web UI</title>
    <script src="https://unpkg.com/@jsweb/ui"></script>
    <script>
      const scope = {
        count: 0,
        inc: 'Increment',
        dec: 'Decrement',
        increment() {
          this.count++
        },
        decrement() {
          this.count--
        },
      }

      jsweb.ui.createScope('body', { scope })
    </script>
  </head>
  <body>
    <div ui:scope="scope">
      <h1>JS Web UI</h1>
      <p>Counter: <span ui:text="count"></span></p>
      <button ui:text="inc" @click="increment()"></button>
      <button ui:text="dec" @click="decrement()"></button>
    </div>
  </body>
</html>
```

### TypeScript / ESM

#### Object Literal Approach (`ThisType`)

Thanks to `ThisType<T & ScopeContext>`, methods and getters inside plain object literals get full autocomplete and strict `this` typing—including both state properties and the `$refs`, `$emit`, and `$el` helpers:

```typescript
import { createScope, reactive, watch } from '@jsweb/ui'

const scope = reactive({
  count: 0,
  inc: 'Increment',
  dec: 'Decrement',

  get double() {
    return this.count * 2
  },

  increment() {
    this.count++
    this.$emit('changed', this.count)
    this.$refs.get('myInput')?.focus()
  },
  decrement() {
    this.count--
  },
})

// Watch changes with generic type inference, oldValue/newValue, and immediate execution
const unwatch = watch(
  () => scope.count,
  (newVal, oldVal) => {
    console.log(`Counter changed from ${oldVal} to ${newVal}`)
  },
  { immediate: true },
)

createScope('#container', { scope })
```

#### Object-Oriented Approach with the `Scope` Class

You can also use TypeScript classes by extending the built-in `Scope` base class:

```typescript
import { createScope, reactive, Scope } from '@jsweb/ui'

class CounterScope extends Scope {
  count = 0
  inc = 'Increment'
  dec = 'Decrement'

  get double() {
    return this.count * 2
  }

  increment() {
    this.count++
    this.$emit('changed', this.count)
    this.$refs.get('myInput')?.focus()
  }

  decrement() {
    this.count--
  }

  // Override $emit whenever you need custom event behavior:
  protected override $emit(event: string, detail?: any) {
    console.log(`[Counter] Event emitted: ${event}`, detail)
    super.$emit(event, detail)
  }
}

const scope = reactive(new CounterScope())
createScope('#container', { scope })
```

## JavaScript / TypeScript API

### `createScope<T>(selectorOrElement, context?)`

Initializes and mounts reactivity on the specified DOM element or selector.

- **`selectorOrElement`**: CSS selector string (e.g., `'#app'`, `'body'`) or an `HTMLElement` instance.
- **`context`**: Optional initial state/context object, contextually typed with `ThisType<T & ScopeContext>`. Automatically injects `$el`, `$emit`, and `$refs`.

### `reactive(target)`

Wraps an object or array in a fine-grained reactive `Proxy`.

- **Object Literals**: Typed with `ThisType<T & ScopeContext>` for full `this` inference and autocomplete (including computed getters and the `$refs`, `$emit`, and `$el` helpers without needing `?.`).
- **Class Instances**: Supports instances extending `Scope` as well as custom classes.
- **Arrays**: Intercepts mutating methods (`push`, `pop`, `splice`, etc.) with batching and tracks `length` dependencies.
- **Deep Reactivity**: Nested objects and arrays are lazily wrapped on access.

### `Scope`

Utility base class for object-oriented scopes in TypeScript. Provides read-only `$el` and `$refs`, plus a default `protected` `$emit` method that subclasses can override (`override`).

```typescript
export class Scope {
  readonly $el: HTMLElement
  protected readonly $refs: Map<string, any>
  protected $emit(event: string, detail?: any): void
  declare $index?: number
  declare $key?: any
  constructor(init?: Record<string, any>)
}
```

### `watch<T>(source, callback, options?)`

Observes reactive changes and invokes a callback whenever the watched value changes.

- **`source`**: A reactive object (deeply traversed) or a getter function returning the value to observe (e.g., `() => state.count`).
- **`callback`**: `(newValue: T, oldValue: T | undefined) => void`.
- **`options`**: `{ immediate?: boolean }` to fire the callback immediately upon registration.
- **Returns**: A `stop()` function that stops watching and cleans up dependencies.

## Development

```bash
npm install        # installs devDependencies only
npm run dev        # manual demo in index.html
npm test           # Vitest + jsdom suite (single run)
npm run test:watch # Vitest in watch mode
npm run build      # type-check + ESM/UMD build + publish metadata
```

The test suite covers reactivity, directives, two-way bindings, list reconciliation, events/modifiers, `$refs`, and `ui-cloak`. Real-browser tests (FOUC, focus management, and UMD distribution) are planned for a later phase with Playwright.
