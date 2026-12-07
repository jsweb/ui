# Technical Specification: JS/TS Micro-Framework (@jsweb/ui)

## 1. Overview

**@jsweb/ui** is a frontend micro-framework focused on _Progressive Enhancement_ and Developer Experience (DX). It delivers the modern reactivity of frameworks like Vue 3 (Composition API) alongside Alpine.js-style declarative HTML attributes—requiring no build step when used standalone, while remaining fully optimized for tree-shaking in modern bundler workflows.

## 2. Architectural Pillars

- **No Virtual DOM:** Fine-grained reactivity powered by `Proxy`, applying updates directly to real DOM nodes.
- **Dual Distribution:**
  - **Standalone:** Single bundle (UMD) for direct inclusion via `<script src="...">`.
  - **Module:** ESM package with named exports and Tree-Shaking support.
- **Hybrid Context:** Supports defining state via plain object literals (POJOs) contextually typed with `ThisType<T & ScopeContext>` or TypeScript classes extending the base `Scope` class.
- **Template Engine:** Driven by custom HTML attributes (`ui:*` for directives and `ui@*` for events, with `:` and `@` shorthands).

## 3. Core Engine Specifications

### A. Reactivity System

- **Mechanism:** `Proxy`-based reactivity paired with the `ReactiveEffect` class. State reads and writes are intercepted to trigger effects with precise dependency tracking, lifecycle control (`stop`, `cleanup`), and leak prevention.
- **Array Mutation Batching:** Mutator methods (`push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill`, `copyWithin`) execute multiple internal `set` operations. Triggers are batched so dependent effects run only once after the array reaches its final state, preventing intermediate renders with duplicate keys.
- **Nested Effects:** `activeEffect` is stacked and restored around every execution, ensuring outer effects keep tracking dependencies read after an inner effect runs (for example, child bindings created inside `:for`).
- **Global State:** A reactive object can be exported from a module and imported across multiple components/contexts as shared state.
- **Global Effect:** Supports creating global effects that react to changes in any shared state.
- **Local State:** Supports component-scoped state that reacts only within its local context.
- **Local Effect:** Supports component-scoped effects bound to a specific DOM subtree.
- **Lifecycle:** Supports attaching reactive effects to DOM element lifecycles.
- **Cleanup:** Automatically cleans up effects and external listeners when elements are torn down via `cleanupTree`.
- **Watchers:** Implemented via the `watch` API, reacting to changes with `newValue`/`oldValue` arguments and optional `immediate` execution.
- **Computed Properties:** Expressed through native JavaScript getters (`get prop() { ... }`), automatically tracking dependencies read during evaluation.
- **TypeScript-First DX:** Strict `this` typing via `ThisType<T & ScopeContext>` for object literals and the `Scope` base class for OOP-style scopes.
- **Composition API:** Supports composing and nesting reactive state and effects cleanly.

### B. Expression Evaluator

- **Implementation:** Uses `new Function()` with `with(this)`.
- **Execution Strategy:** Evaluates expressions declared in HTML in a scoped context:
  1. Wraps the scope object in a Context Proxy for local/parent property resolution.
  2. Compiles a dynamic function: `new Function('with(this) { ... }')`.
  3. Invokes the function with the reactive context bound to `this`.
  4. For event handlers, also injects the native `$event` variable.

### C. Template Parser

- **Traversal:** Recursive DOM traversal (`parseNode`) to locate and process directives in a deterministic order.
- **Attribute Cleanup:** Directive attributes (`ui:*`, `ui@*`, `:*`, `@*`, and `ui-cloak`) are stripped from the DOM after initialization to keep runtime markup clean.

## 4. Syntax & Directives

| Directive    | Shorthand  | Description                                                                     | Example                                    |
| :----------- | :--------- | :------------------------------------------------------------------------------ | :----------------------------------------- |
| `ui:scope`   | `:scope`   | Defines the state/context object for the element and its descendants.           | `<div :scope="{ count: 0 }">`              |
| `ui:text`    | `:text`    | Synchronizes `textContent` with a variable or expression.                       | `<span :text="count"></span>`              |
| `ui:bind`    | `:bind`    | Two-way data binding for inputs, checkboxes, radios, selects, and textareas.    | `<input :bind="name">`                     |
| `ui:if`      | `:if`      | Inserts/removes the element from the DOM using a Comment node placeholder.      | `<div :if="count > 0">`                    |
| `ui:for`     | `:for`     | Renders a list of elements from an array (`in` or `of` syntax).                 | `<li :for="item of items">`                |
| `ui:key`     | `:key`     | Reconciliation key for reusing and recycling DOM nodes in lists.                | `<li :for="item of items" :key="item.id">` |
| `ui:class`   | `:class`   | Dynamic CSS class binding (boolean object, array, or string).                   | `<div :class="{ active: isActive }">`      |
| `ui:style`   | `:style`   | Dynamic inline style binding (key/value object of CSS properties).              | `<div :style="{ color: textColor }">`      |
| `ui:ref`     | `:ref`     | Indexes HTML elements in a `Map` accessible via `$refs` (supports list keys).   | `<input :ref="myInput">`                   |
| `ui-cloak`   | —          | Static marker that hides the element via CSS until parsed, then removes itself. | `<div ui-cloak>`                           |
| `ui:[attr]`  | `:[attr]`  | Native HTML attribute binding with boolean support (e.g., `disabled`, `href`).  | `<button :disabled="count > 10">`          |
| `ui@[event]` | `@[event]` | Event listeners with `$event` support and chained modifiers.                    | `<button @click.prevent="save">`           |

> `ui-cloak` is an intentional exception to the naming convention: it is a static presence-based marker rather than an expression directive, so it uses a hyphen instead of a colon and has no shorthand. It relies on an application-provided CSS rule (`[ui-cloak] { display: none !important; }`) and is removed once the element's subtree finishes parsing.

### Event Modifiers

- `.prevent`: Calls `$event.preventDefault()`.
- `.stop`: Calls `$event.stopPropagation()`.
- `.self`: Executes the handler only when `$event.target === el`.
- `.outside`: Executes the handler when the event occurs outside the element, with automatic `document` listener cleanup when the node is cleaned up.

### Context Helpers & Variables

- `$refs`: Native `Map` indexing referenced elements (single elements, or nested `Map`s for items in keyed loops).
- `$emit(eventName, detail?)`: Dispatches bubbling, composed `CustomEvent`s (`bubbles: true`, `composed: true`) from the current scope element.
- `$event`: Native event object exposed in event expressions or passed as the first argument to direct method references.
- `$index`: Zero-based numeric index of the current iteration in `ui:for` / `:for` loops.
- `$key`: Evaluated key of the current iteration in `ui:for` / `:for` loops.

## 5. Engineering Requirements

- **Language:** Strict TypeScript.
- **Build Tool:** Vite (configured for `build.lib` producing `es` and `umd` bundles).
- **Memory Management:** Ensure cleanup of event listeners, refs, and reactive effects when nodes are removed (via `cleanupTree`).
- **Zero Dependencies:** The core runtime must have zero external dependencies.
- **Code Style:** Functional, modular TypeScript with clear JSDoc comments explaining the internals of the Proxy reactivity engine, parser, and directives.

---

### Build Stack (Vite)

The library build in `vite.config.ts` satisfies both Standalone and Module distribution targets:

```typescript
import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'

export default defineConfig({
  build: {
    lib: {
      name: '@jsweb/ui',
      formats: ['es', 'umd'],
      entry: './src/index.ts',
      fileName: (format: string) => `index.${format}.js`,
    },
    sourcemap: true,
    minify: 'terser',
  },
  plugins: [dts({ include: ['src'], insertTypesEntry: true })],
})
```

---

### Testing (Vitest + jsdom)

- **Unit & Integration:** Fast automated test suite with Vitest and jsdom in `tests/`, covering reactivity, directives, `:bind`, list reconciliation, events/modifiers, `$refs`, and `ui-cloak`.
- **Zero Runtime Overhead:** Vitest and jsdom are strictly `devDependencies`.
- **Real Browser (Phase 2):** Playwright is reserved for real-browser behaviors (`ui-cloak` FOUC, input focus, and UMD bundle verification).
