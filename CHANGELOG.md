# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/).

---

## [Unreleased]

### Added

- **Automated Test Suite (Vitest + jsdom)**: Regression coverage for reactivity (deep proxy, `watch`, array mutator batching, and nested effects), directives, `:bind`, keyed lists (`:for`/`:key`), events and modifiers, `$refs`, and `ui-cloak`. `npm test` now runs `vitest run`, `npm run test:watch` runs in watch mode, and `npm run format:check` verifies formatting without modifying files. Vitest and jsdom are added strictly as `devDependencies`; the runtime remains dependency-free.

### Changed

- **English (US) Standardization**: Translated all documentation (`README.md`, `PROJECT.md`, `CHANGELOG.md`, `AGENTS.md`), source code comments/JSDoc, test descriptions, build script messages, and the `index.html` demo from Brazilian Portuguese to American English as the project's default language.

---

## [1.3.4] - 2026-10-29

### Added

- **Static `ui-cloak` Directive**: Presence-based marker that hides an element via CSS (`[ui-cloak] { display: none !important; }`) until its subtree is parsed, preventing FOUC. The attribute is automatically removed after parsing and composes cleanly with `:scope`, `:if`, and `:for`. As a static marker, it takes no expression and has no shorthand (unlike `ui:*`/`:*` directives).

### Fixed

- **List Reconciliation on Array Mutations**: Methods like `splice`, `shift`, `unshift`, `sort`, and `reverse` perform multiple internal `set` operations and previously triggered effects on intermediate states where keys could temporarily appear duplicated, leaving orphaned or duplicate DOM nodes. Array mutators are now batched so effects run once after the array reaches its final state. `:for` reconciliation also tracks nodes in per-key queues so transient duplicate keys never overwrite entries in the `Map`.
- **Dependency Tracking in Nested Effects**: `ReactiveEffect.run()` previously reset `activeEffect = null` on exit instead of restoring the outer effect. With nested effects (such as a `:for` loop whose children have their own bindings), the outer effect stopped tracking dependencies read after the inner effect ran. The active tracking context is now properly stacked and restored on exit.

---

## [1.3.3] - 2026-09-25

### Changed

- **AI Agent Skill Directory Structure**:
  - Moved the skill file from the repository root (`SKILL.md`) to the dedicated subdirectory [`skills/jsweb-ui/SKILL.md`](./skills/jsweb-ui/SKILL.md), following the official Agent Skills ecosystem convention ([skills.sh](https://skills.sh)).
  - Ensures `npx skills add jsweb/ui` downloads only the skill directory contents instead of pulling source code (`src/`), build output (`dist/`), and repository configs into user projects.
- **Build & Metadata Automation (`publish.js`)**:
  - Updated [`publish.js`](./publish.js) to copy `skills/jsweb-ui/SKILL.md` to `dist/SKILL.md` during `npm run build`.
- **`package.json` Scripts**:
  - Removed the `version` lifecycle hook from `package.json`, keeping the build decoupled from versioning and centralized in the distribution scripts (`npm run dist` / `npm run push`).
- **Internal Documentation**:
  - Updated skill file references across project docs and the internal workflow skill [`.agents/skills/update-documentation/SKILL.md`](./.agents/skills/update-documentation/SKILL.md).

---

## [1.3.2] - 2026-09-25

### Fixed

- **npm Publish Target**: Fixed the release workflow to package and publish exclusively from `dist/` (`npm publish ./dist`), preventing source files (`src/`), internal configs, and extraneous files from being included in the published npm package.
- **`package.json` Entry Points**: Fixed `main`, `module`, and `exports` in the root `package.json` to point to `dist/index.umd.js` and `dist/index.es.js` (replacing legacy `ui.*` paths), preserving local development compatibility.

### Changed

- **Release & Automation Scripts**:
  - Added `npm run dist` (`npm run build && npm publish ./dist`) to build and publish directly from `dist/`.
  - Updated `npm run push` to run `git push && git push --tags && npm run dist`.
  - Moved the lifecycle hook from `preversion` to `version` in `package.json` so the build and `publish.js` run after version bumping, syncing the new version into `dist/package.json`.
- **Root Publish Guardrail**: Added a `prepublishOnly` script to the root `package.json` to abort accidental `npm publish` runs outside `dist/`.
- **Clean Type Declarations**: Configured `include: ['src']` in `vite-plugin-dts` inside `vite.config.ts` so files like `vite.config.d.ts` no longer leak into `dist/`.

---

## [1.3.1] - 2026-09-24

### Added

- **Contextual `ThisType<T & ScopeContext>` Typing**: Added `ThisType` to the `reactive` and `createScope` signatures, delivering autocomplete and strict `this` typing in object literal methods and getters, with direct non-optional access to `$refs`, `$emit`, and `$el`.
- **`Scope` Base Class & `ScopeContext` Interface**: Exported the `Scope` utility class and `ScopeContext` interface for typed object-oriented scopes (`class MyScope extends Scope`). On `Scope`, `$el` and `$refs` are read-only properties (keeping `$refs`'s original `Map` instance intact) and `$emit` is a `protected` method dispatching on `$el` that subclasses can override (`override`).
- **Generic Typing on `watch<T>`**: Improved `watch` type signatures for `newValue` and `oldValue` inference.
- **Open AI Agent Skill (`SKILL.md`)**: Added [`skills/jsweb-ui/SKILL.md`](./skills/jsweb-ui/SKILL.md) for direct integration with AI coding agents via `npx skills add jsweb/ui`.
- **Workspace Skill (`update-documentation`)**: Added [`.agents/skills/update-documentation/SKILL.md`](./.agents/skills/update-documentation/SKILL.md) for ongoing documentation auditing and synchronization.
- **Semantic Changelog (`CHANGELOG.md`)**: Added [`CHANGELOG.md`](./CHANGELOG.md) following Keep a Changelog.
- **Build & Metadata Automation**: Updated [`publish.js`](./publish.js) to sync `SKILL.md` and `CHANGELOG.md` into `dist/` during the npm package build.
- **Publish Script**: Added `npm run push` to `package.json` to automate pushing git tags and publishing to npm.

---

## [1.3.0] - 2026-09-18

### Added

- **`:ref` / `ui:ref` Directive**: Indexes DOM elements into the contextual `$refs` `Map`.
- **Nested List Refs**: Inside `:for` loops with `:key`, `$refs.get(name)` returns a nested `Map` keyed by item key (`$key`).
- **Automatic Ref Cleanup**: Automatically unregisters elements from `$refs` when nodes are cleaned up.
- **`.outside` Event Modifier**: Captures clicks and events occurring outside the element (ideal for modals and dropdowns) with automatic `document` listener cleanup on teardown.
- **List DOM Node Reconciliation & Recycling**: Tracks `:for` nodes by `:key`, recycling existing DOM instances to avoid unnecessary reflows.

---

## [1.2.8] - 2026-05-20

### Refactored

- Cleaned up unused imports and dead code in the parser and reactivity core.

---

## [1.2.7] - 2026-05-20

### Added

- Enhanced `watch` with deep traversal (`traverse`) and `{ immediate: true }` support.

---

## [1.2.6] - 2026-05-20

### Added

- **`:class` / `ui:class` Directive**: Reactive CSS class binding supporting boolean objects, arrays, and strings while preserving static classes.
- **`:style` / `ui:style` Directive**: Reactive inline style binding with automatic removal of cleared properties.

---

## [1.2.5] - 2026-05-18

### Fixed

- Improved error handling in expression evaluation (`evaluate` and `evaluateEvent`).
- Fixed `this` binding for getters used as computed properties.

---

## [1.2.4] - 2026-05-18

### Added

- Automatic support for computed properties via native JavaScript getters (`get prop() { ... }`) on `reactive()` objects.

---

## [1.2.3] - 2026-05-18

### Added

- Added `preversion` script to `package.json` to run the build before version bumps.

### Refactored

- Removed legacy `hasDirective` helper.

---

## [1.2.2] - 2026-05-18

### Refactored

- Simplified warning logging in the expression evaluator.

---

## [1.2.1] - 2026-05-17

### Added

- Added `publish.js` script to generate a minimal package in `dist/` and streamline npm publishing.

---

## [1.2.0] - 2026-05-09

### Added

- Exported the `watch(source, callback, options?)` API for observing reactive state.
- Reorganized main exports (`createScope`, `reactive`, `watch`).

---

## [1.1.0] - 2026-05-09

### Added

- Injected the `$emit(eventName, detail?)` context helper for dispatching native `CustomEvent`s (`bubbles: true`, `composed: true`).
- Standardized the mounting API name to `createScope`.

---

## [1.0.0] - 2026-05-07

### Added

- First stable release of `@jsweb/ui`.
- Fine-grained `Proxy` + `ReactiveEffect` reactivity engine (no Virtual DOM).
- Sandboxed dynamic expression evaluator.
- Core directives: `ui:scope`, `ui:text`, `ui:bind`, `ui:if`, `ui:for`, `ui:[attr]`, and `ui@[event]`.
- Event modifiers: `.prevent`, `.stop`, and `.self`.
- Dual distribution: ESM for bundlers and UMD/Standalone for direct CDN usage.
