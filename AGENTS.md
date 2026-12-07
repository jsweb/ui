# AGENTS.md — @jsweb/ui

Guide for AI agents working in this repository. Read this before modifying code, documentation, or build configuration.

## 1. Overview

`@jsweb/ui` is a frontend micro-framework written in TypeScript with **no Virtual DOM** and **zero runtime dependencies**. It combines fine-grained `Proxy`-based reactivity (inspired by Vue 3's Composition API) with declarative HTML attribute directives (inspired by Alpine.js). Updates are applied directly to real DOM nodes.

- **Target audience:** lightweight applications, widgets, and progressive enhancement, with or without a build step.
- **Dual distribution:** ESM (`dist/index.es.js`) for bundlers and UMD (`dist/index.umd.js`) for `<script src>`.
- **Browser global:** `window.jsweb.ui` exposes `createScope`, `reactive`, `watch`, and `Scope`.
- **Version:** check `package.json` and `CHANGELOG.md` (do not hardcode version numbers in code or docs without updating both).

## 2. Commands

| Command                | Purpose                                                                                     |
| :--------------------- | :------------------------------------------------------------------------------------------ |
| `npm install`          | Installs `devDependencies` only.                                                            |
| `npm run dev`          | Starts Vite with the `index.html` demo (main manual test harness for the framework).        |
| `npm run build`        | Runs `tsc` (type-check with `noEmit`), `vite build`, and `publish.js` (`dist/` + metadata). |
| `npm run preview`      | Serves the production build.                                                                |
| `npm run format`       | Applies Prettier across the repository.                                                     |
| `npm run format:check` | Checks formatting without modifying files (useful for CI).                                  |
| `npm test`             | Runs the automated test suite once (`vitest run`, jsdom environment).                       |
| `npm run test:watch`   | Runs the test suite in watch mode during development.                                       |
| `npm run index`        | Generates context indices: `repomix` (`repomix-output.md`) and `codegraph` (`.codegraph/`). |
| `npm run dist`         | `npm run build && npm publish ./dist` — maintainers only.                                   |
| `npm run push`         | Pushes commits/tags + publishes — maintainers only.                                         |

Build and publishing rules:

- **Never** run `npm publish` from the repository root. The `prepublishOnly` script aborts it; the proper publish command is `npm run dist`, which publishes only `dist/`.
- `publish.js` strips `scripts` and `devDependencies`, rewrites entry paths, and copies `LICENSE`, `README.md`, `CHANGELOG.md`, and `skills/jsweb-ui/SKILL.md` into `dist/`.
- `dist/`, `node_modules/`, `repomix-output.md`, and `.codegraph/` are generated artifacts. Do not edit `dist/` directly or treat `repomix-output.md` as the source of truth; the source of truth is `src/`.

## 3. Repository Map

| Path                                           | Responsibility                                                                                                               |
| :--------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------- |
| `src/reactivity.ts`                            | Reactivity engine: `ReactiveEffect`, `effect`, `track`, `trigger`, `reactive`, `traverse`, `watch`, `Scope`, `ScopeContext`. |
| `src/parser.ts`                                | Mounting & template engine: `createScope`, `createContext`, `parseNode`, directives, list reconciliation, cleanup.           |
| `src/evaluator.ts`                             | Expression and event evaluation using `new Function` + `with(this)`.                                                         |
| `src/index.ts`                                 | Single public export surface; also registers `window.jsweb.ui`.                                                              |
| `index.html`                                   | Manual smoke-test demo: loads `src/index.ts` via Vite and exercises all directives.                                          |
| `vite.config.ts`                               | Library build (ES + UMD), sourcemaps, Terser minification, and `.d.ts` generation (`vite-plugin-dts`).                       |
| `vitest.config.ts`                             | Test runner config: `jsdom` environment, `tests/setup.ts`, and `tests/**/*.test.ts` glob.                                    |
| `tests/`                                       | Regression test suite (Vitest): reactivity, directives, bindings, lists, events, refs, and `ui-cloak`.                       |
| `tests/helpers/mount.ts`                       | Mounting helper using `createScope` with automatic `cleanupTree` teardown between tests.                                     |
| `tsconfig.json`                                | Strict TypeScript (`strict`, `noUnusedLocals`, `noUnusedParameters`), `noEmit`, `ESNext` target/module.                      |
| `publish.js`                                   | Minimal package preparation for publishing `dist/`.                                                                          |
| `README.md`                                    | Public documentation (American English): installation, directives, examples, and API.                                        |
| `PROJECT.md`                                   | Technical specification and architecture (American English).                                                                 |
| `CHANGELOG.md`                                 | Keep a Changelog history (American English), including `[Unreleased]`.                                                       |
| `skills/jsweb-ui/SKILL.md`                     | AI coding agent skill (American English), published with the package and installable via `npx skills add jsweb/ui`.          |
| `.agents/skills/update-documentation/SKILL.md` | Internal documentation audit and synchronization workflow.                                                                   |

## 4. Core Architecture

### 4.1 Reactivity (`src/reactivity.ts`)

- `ReactiveEffect` stores `fn`, `active`, and its `deps` set. `run()` clears stale dependencies, pushes a new `activeEffect`, executes the function, and **restores the previous effect** (required for nested effects). `stop()` cleans up and deactivates the effect.
- Dependency tracking uses `activeEffect` (module global), `targetMap` (`WeakMap<object, Map<key, Set<ReactiveEffect>>>`), `effectMap`, and `proxyMap` (proxy cache).
- `reactive()` lazily deep-proxies objects and arrays, caches one proxy per raw target, and bypasses `Map`, `Set`, `WeakMap`, `WeakSet`, `Date`, `RegExp`, and DOM `Node` instances. The internal `_isReactive` flag prevents double-wrapping.
- `set` triggers only when a key is newly added or its value actually changes; on arrays, adding an index also triggers `length`.
- Array mutators (`push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill`, `copyWithin`) are intercepted and executed with `batchDepth > 0`: triggers are queued in `pendingTriggers` and each affected effect runs **once** against the final state. Do not replace these with direct `Array.prototype` calls without preserving batching.
- Computed properties are **native getters** (`get total() { ... }`). There is no `computed()` helper.
- `watch(source, cb, { immediate })` accepts a getter or reactive object (deeply traversed via `traverse`) and returns `stop`.
- `Scope` provides `$el`, `$refs`, and `$emit` (`protected`, overridable); `$el` uses `declare` and is assigned at mount time—do not initialize it in the constructor.

### 4.2 Parser & Context (`src/parser.ts`)

- `createScope(selectorOrElement, context?)` finds the element, injects `$el`, `$emit`, and `$refs` onto the context (mutating the provided object), and calls `parseNode`.
- `parseNode` processes element nodes only, in this order: `:scope` → `:for` (returns immediately once processed) → `:if` → attributes → children.
- `createContext(scope, parent)` returns a `Proxy` that resolves properties in the local scope first and then in the parent, supporting both inheritance and shadowing. Writes to properties that exist on the parent mutate the parent.
- `:scope` evaluates its expression; if the result is falsy, the element and its children **are not parsed** (`processScope` returns `undefined`).
- Lists (`:for`): the original element is replaced with a UUID-tagged comment anchor; each item is cloned and parsed with its own context. Nodes are recycled by `:key` (or index if omitted); removed items go through `cleanupTree`, executing every `stop()` registered in `_effects`. Reconciliation maintains a **per-key queue of nodes** (`Map<any, RenderedNode[]>`) so nodes are never lost when a key appears duplicated in transient states.
- `:if`: uses a comment anchor to insert or remove the element based on the expression. It does **not** call `cleanupTree` when hiding; effects are stopped only when an ancestor is cleaned up (e.g., list item removal). Event handlers guard against detached nodes with `el.isConnected`.
- Every processed directive removes its attributes from the DOM. Any unknown attribute prefixed with `ui:` or `:` is treated as a native attribute binding.
- `ui-cloak` is detected at the start of `parseNode` and removed **after** child parsing completes, preventing uninitialized content from flashing. It depends on application-provided CSS (`[ui-cloak] { display: none !important; }`) and is not treated as an attribute binding.
- `bindEffect(node, fn)` records `stop` in `node._effects`; always use it when creating effects to ensure proper cleanup.

### 4.3 Evaluator (`src/evaluator.ts`)

- Expressions run inside `new Function("with(this) { return ... }")` with the context bound as `this`.
- `evaluate` swallows errors and returns `undefined`; `evaluateEvent` logs a warning to the console.
- For events, a bare identifier (e.g., `@click="save"`) is invoked as a function receiving `$event`; compound expressions are executed as statements.
- Using `new Function` requires environments that allow `unsafe-eval` (keep CSP constraints in mind).

### 4.4 Public API (`src/index.ts`)

Exports only `reactive`, `watch`, `createScope`, `Scope`, `ScopeContext`, and `Context`. Signature changes or removals are potentially **breaking changes**: they require documentation updates, `CHANGELOG.md` entries, and an appropriate SemVer major bump.

### 4.5 Tests (`tests/`)

- Stack: **Vitest + jsdom**, both in `devDependencies`. The runtime remains dependency-free.
- Tests import `src/` directly (not `dist/`), so they do not require running `npm run build` beforehand.
- `tests/setup.ts` ensures `crypto.randomUUID` is available in jsdom and runs `cleanupMounts()` in `afterEach`.
- `tests/helpers/mount.ts` mounts HTML into an isolated host, calls `createScope`, and returns `dispose()`; `dispose` runs `cleanupTree` and removes the host. Use a fresh state object per test—`createScope` mutates the passed object (`$el`, `$emit`, `$refs`).
- Current coverage: reactivity (proxy, watch, array batching, nested effects), directives, `:bind`, lists/`:key`, events/modifiers, `$refs`, and `ui-cloak`.
- `tsconfig.json` includes only `src/` and `vite.config.ts`; tests are type-checked/run by Vitest, not by the build's `tsc` step.
- Playwright is not part of Phase 1. Reserve it for behaviors that require a real browser (`ui-cloak` FOUC, focus, `.outside`, and UMD bundle checks) when Phase 2 starts.

## 5. Directives, Modifiers, and Helpers

Every expression directive accepts both a long form (`ui:*`, `ui@*`) and a shorthand (`:*`, `@*`). When creating or updating an expression directive, support **both forms**. The intentional exception is `ui-cloak`: a static presence-based marker with no expression and no shorthand (uses a hyphen to keep the `[ui-cloak]` CSS selector simple).

| Directive    | Shorthand  | Behavior                                                          |
| :----------- | :--------- | :---------------------------------------------------------------- |
| `ui:scope`   | `:scope`   | Defines local state and merges it with the parent context.        |
| `ui:text`    | `:text`    | Syncs `textContent` (`null`/`undefined` → empty string).          |
| `ui:bind`    | `:bind`    | Two-way binding for input, textarea, checkbox, radio, and select. |
| `ui:if`      | `:if`      | Mounts/unmounts the element using a comment node anchor.          |
| `ui:for`     | `:for`     | Iterates over arrays with `item in/of list` syntax.               |
| `ui:key`     | `:key`     | List reconciliation key.                                          |
| `ui:class`   | `:class`   | Class binding via string, array, or boolean object.               |
| `ui:style`   | `:style`   | Inline style binding via object, removing cleared keys.           |
| `ui:ref`     | `:ref`     | Registers the element in `$refs` (`Map`).                         |
| `ui-cloak`   | —          | Hides via CSS until parsed; removed after subtree parsing.        |
| `ui:[attr]`  | `:[attr]`  | Native attribute binding (falsy removes, `true` sets empty attr). |
| `ui@[event]` | `@[event]` | Event listener with modifier support.                             |

Event modifiers: `.prevent`, `.stop`, `.self`, `.outside` (`document` listener with cleanup registered in `_effects`).

Context helpers: `$refs` (`Map`; inside keyed `:for` loops, `$refs.get(name)` returns a nested `Map` keyed by `$key`), `$emit(event, detail?)` (`CustomEvent` with `bubbles` and `composed`), `$event`, `$index`, `$key`, `$el`.

## 6. Critical Rules for Agents

1. **Zero runtime dependencies.** New libraries may only be added to `devDependencies` with clear justification.
2. **Do not introduce Virtual DOM, JSX, or external framework APIs.** The engine operates directly on the real DOM.
3. **Always use `:key` with `:for`.** Without a key, reconciliation falls back to index and may leak state between items.
4. **Use native getters for computed values.** Do not add a `computed()` helper or manual caching.
5. **State mutated from JavaScript must be wrapped in `reactive()`.** Mutating a raw object will not trigger effects.
6. **Register cleanup for every effect and external listener.** Use `bindEffect` for effects; `document`/external listeners must be removed in `cleanupTree` and/or guarded by `isConnected`.
7. **Strip directive attributes after processing.** Runtime CSS and external DOM queries must not rely on them remaining in the DOM.
8. **Access refs as a `Map`:** `$refs.get('name')` and, in keyed lists, `$refs.get('name').get(key)`.
9. **Do not edit generated artifacts** (`dist/`, `.codegraph/`, `repomix-output.md`, or `package-lock.json` manually).
10. **Do not publish from the root directory.** Only run `npm run dist` when explicitly requested.
11. **Preserve standalone browser compatibility:** no Node-only APIs in `src/`, and guard any top-level `window`/`document` access during import.
12. **Verify with automated tests.** Run `npm test` for the Vitest/jsdom suite and `npm run build` for type-checking + build. Use `npm run dev` + `index.html` to visually inspect behaviors jsdom does not cover (FOUC, focus, CSS).

## 7. Code Conventions

- Strict TypeScript, ESM modules, `ESNext` target/module.
- Prettier: no semicolons, single quotes, 2-space indentation, 80-character print width (`npm run format`).
- Functional, modular architecture; preserve the `reactivity` / `parser` / `evaluator` separation.
- Use **American English** across all source comments, JSDoc, test descriptions, documentation (`README.md`, `PROJECT.md`, `CHANGELOG.md`, `AGENTS.md`), and the public skill (`skills/jsweb-ui/SKILL.md`).
- Avoid `any` where a precise type is practical; parser internals use `any` for dynamic template contexts.
- Commit messages follow Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `build:`, `chore:`).
- Versioning follows SemVer; record notable changes in `CHANGELOG.md` before publishing.

## 8. Checklist for Adding or Modifying a Directive

1. Implement in `src/parser.ts`, integrating into the appropriate step (`parseNode` for structural directives; `processAttributes` for others).
2. Support both syntaxes (`ui:x` and `:x`, or `ui@x` and `@x`) when applicable; `ui-cloak` is the intentional exception with no shorthand.
3. Ensure detection runs before the generic native attribute binding fallback.
4. Create reactive effects with `bindEffect` and register cleanup for listeners/refs.
5. Remove directive attributes from the DOM after initialization.
6. Preserve context inheritance/shadowing and `$index`/`$key` behavior inside loops.
7. Update documentation: `README.md`, `PROJECT.md`, `skills/jsweb-ui/SKILL.md`, and `CHANGELOG.md`.
8. Run `npm run format`, `npm test`, and `npm run build`.
9. Manually verify the use case in `index.html` with `npm run dev` (including removing list items and conditionals to check for leaks).

## 9. Documentation Synchronization

The project maintains four documents that must stay synchronized with one another and with `src/`:

| File                       | Audience         | Contents                                             |
| :------------------------- | :--------------- | :--------------------------------------------------- |
| `README.md`                | Users / devs     | Installation, directives, examples, and API.         |
| `PROJECT.md`               | Maintainers      | Technical specification and architectural decisions. |
| `skills/jsweb-ui/SKILL.md` | AI coding agents | Operational reference, rules, and usage patterns.    |
| `CHANGELOG.md`             | Everyone         | Notable changes in Keep a Changelog format.          |

A detailed workflow lives in `.agents/skills/update-documentation/SKILL.md`; follow it whenever updating documentation. After editing docs, run `npm run format` and `npm run build`, and confirm `dist/README.md`, `dist/CHANGELOG.md`, and `dist/SKILL.md` were updated.

## 10. Known Gotchas

- `evaluate` fails silently (`undefined`); if a binding "doesn't show up," check expression syntax and available context, and watch the console for `evaluateEvent` warnings.
- `createScope` injects `$el`, `$emit`, and `$refs` **onto the passed context object**; reusing the same object across multiple mounts shares `$refs`.
- `:if` does not clean up effects when hiding an element; do not assume inner effects stop immediately. Only `cleanupTree` stops them.
- `:for` replaces the original element with one clone per item; attributes on the looped element itself are processed on each clone.
- `processAttributes` treats any unknown `ui:`/`:` attribute as a native attribute binding—any new directive must be matched before that fallback.
- `.outside` attaches a listener to `document`; without cleanup (or the `isConnected` guard), it stays active after the node leaves the DOM.
- `ui-cloak` is removed only when the subtree is parsed; if `:scope` evaluates falsy, the element stays cloaked (safe behavior, since its content was not processed).
- `crypto.randomUUID()` is used for `:if`/`:for` anchors; requires a modern runtime / secure context.
- `new Function` + `with` is intentional (expression sandboxing) and incompatible with strict CSP policies disallowing `unsafe-eval`.
- `Scope.$refs` is `protected` and `Scope.$el` is `declare`-only; actual assignment happens in the parser.
