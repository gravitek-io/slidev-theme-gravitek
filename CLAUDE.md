# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a custom Slidev theme for Gravitek presentations. Slidev is a Markdown-based presentation framework for developers. This theme package provides layouts, components, and styling that align with Gravitek's brand identity.

## Commands

### Development
- `npm run dev` - Start development server with hot reload, opens `example.md` for preview
- `npm run build` - Build the example presentation to static files
- `npm run export` - Export example presentation to PDF
- `npm run screenshot` - Export example presentation to PNG format

### Engine
- `pnpm test` - Engine unit tests (Vitest, `test/engine/`)
- `pnpm typecheck` - Type-check the engine
- `pnpm build:engine` - Compile `engine/` and `diagrams/` to `lib/` (ESM + declarations); runs on `prepack`
- `pnpm demo` - Standalone page `examples/engine.html` rendering the example with the engine alone
- `pnpm export:static` - One static SVG per scenario of the example, in `dist/static/`

### Note on Package Manager
This project uses `pnpm` (indicated by `pnpm-lock.yaml`), though npm commands work due to compatibility.

## Architecture

### Theme Structure

**Layouts** (`/layouts/*.vue`)
- Vue components that define slide page structures
- Available layouts: `cover`, `cover-and-image`, `intro`, `section`, `two-cols-top`
- Layouts use `GravitekLogo`, which switches to the white logo on dark slides
- Layouts can accept props from slide frontmatter (e.g., `gitRepo`, `image`, `imageWidth`)
- Each layout is used by setting `layout: <name>` in slide frontmatter

**Components** (`/components/*.vue`)
- Reusable Vue components for slide content
- `InsightBox`: Highlighted information blocks with types (info, tip, warning, danger), coloured with the tokens
- `FlowDiagram`: Data-driven animated architecture diagram (zones, nodes, edges, scenarios, particles by flow type). A thin wrapper around the engine (below): it only maps props and pauses while its slide is hidden. Example in `diagrams/enterprise-brain.ts`. Manual placement on a 1600 x 800 canvas; `step` (usually `$clicks`) selects the scenario, otherwise it autoplays
- `GravitekLogo`: Logo with light/dark versions handled in CSS
- Components are auto-imported and available in all slides

**Engine** (`/engine/`, framework-free, no Vue or Slidev import)
- `types.ts`: data model (`DiagramData`) and per-format layouts (`DiagramLayout`, `DiagramSource`). `types/flow-diagram.ts` re-exports it for existing decks
  - Node kinds: `box` (default), `person`, `brain` (knowledge store), `agent` (an AI agent, spark in the agent colour), `store` (cylinder: database, bucket, state), `gate` (hexagon: policies, approval, firewall), `stack` (three cards: many instances), and `focal`, the breathing shape, at most one and only when the story revolves around one thing (`tone`: `pro`, `agent` or `ingest`)
  - Node `step` (a numbered badge), edge `label` (a short pill at the middle of the edge), zone `kind: "group"` (a solid lane instead of a dashed trust boundary), scenario `zones` (lit zones, the others dim)
- `geometry.ts`: pure geometry (node sizes, anchors, Bezier edges, focal outline)
- `layout.ts`: `applyLayout` (one manual layout per format) and `validateDiagram` (reference checks)
- `svg.ts`: `renderSvg`, the SVG markup as a string; `static` mode is a standalone file (inlined styles, arrows instead of particles), `live` mode is what `mountFlow` mounts. Text is escaped and numbers coerced: diagram data never injects markup
- `live.ts`: `mountFlow`, the animation (particles, focal pulse, autoplay); `clock: "manual"` + `seededRandom` for frame-exact, reproducible video capture
- `styles.ts`: one stylesheet template, CSS variables with fallbacks (live) or literal values (static)
- `tokens.ts`: token values the engine needs outside the theme; `test/engine/tokens.test.ts` checks they match `styles/tokens.css`
- Published compiled in `lib/` (gitignored). Consumers import `@gravitek/slidev-theme-gravitek/lib/engine/index.js`; the package has no `exports` map on purpose, so Slidev keeps resolving theme files freely

**Styles** (`/styles/`)
- `index.ts`: Style entry point, imports Slidev base styles + tokens + custom CSS
- `tokens.css`: Gravitek design tokens as `--g-*` CSS variables. Light on `:root`, dark on `html.dark` and per slide on `.g-dark` (`.g-light` forces light). Always style with these variables rather than hard-coded colours
- `layout.css`: Custom CSS using UnoCSS utilities and the tokens, defines styling per layout

**Global Components**
- `global-top.vue`: Footer component rendered on all slides (except cover layouts). It is a global-top layer because slide layouts paint their own background, which would hide a global-bottom layer
- Shows Gravitek logo and presentation title
- Uses `useSlideContext()` to access Slidev context, hide on specific layouts and follow a slide's `g-dark` / `g-light` class

**Configuration**
- `uno.config.ts`: UnoCSS configuration defining Gravitek brand colors
- `setup/shiki.ts`: Code syntax highlighting theme configuration (Vitesse light/dark)
- `package.json`: Theme metadata and defaults (fonts, colors, transitions)

### Brand Colors
Source of truth: the Gravitek design system. In UnoCSS:
- `gravitek-primary`: #45BA6B (green, fills only)
- `gravitek-secondary`: #35454F (hoodie slate)
- `gravitek-accent`: #A259FF (purple, fills only)
- `gravitek-primary-text`, `gravitek-accent-text`, `gravitek-muted`: text colours that follow light/dark mode

Fonts: Geist and Geist Mono. Color schema: `both` (light on white, dark on hoodie slate).

### Key Technical Points

1. **Theme Inheritance**: Inherits base Slidev layouts via `@slidev/client/styles/layouts-base.css`
2. **Assets**: Logos in `public/` are imported with `?url` by `GravitekLogo`, so Vite bundles them with the deck. The favicon and the default cover image are still served via jsDelivr CDN.
3. **Layout Detection**: `global-top.vue` uses `$slidev.nav.currentLayout` to conditionally render based on current slide layout
4. **Prop System**: Layouts can receive typed props from slide frontmatter for customization
5. **Scoped Styling**: Uses UnoCSS utilities (`@apply`) for responsive, utility-first styling

## Development Workflow

When modifying the theme:
1. Edit Vue layouts/components or CSS files
2. Check changes in `example.md` via `npm run dev`
3. Update `example.md` to showcase new features
4. Test export functionality before releasing

## Releasing

Publishing is manual (no CI release workflow), once the release PR is merged:
1. The version bump (`version` in `package.json`, semver) is part of the release PR; then `git switch main && git pull`
2. `pnpm install --frozen-lockfile`, `pnpm test`, then `npm pack --dry-run` (it compiles `lib/` through `prepack`) and check the tarball contents. The `files` field in `package.json` is a whitelist: a new top-level folder or file the theme needs must be added there, and local folders (`.claude/`, `.github/`, `.vscode/`) must never be published
3. Optional but recommended for a change in the engine or the packaging: install the tarball (`npm pack`) in a scratch deck and check a diagram slide, and an import of `lib/engine/index.js` from Node
4. `npm whoami` (else `npm login`), then `pnpm publish`; check with `npm view @gravitek/slidev-theme-gravitek version`
5. Annotated tag on the published commit: `git tag -a vX.Y.Z -m "vX.Y.Z"` and `git push origin vX.Y.Z`
6. GitHub release from the tag: `gh release create vX.Y.Z --title "vX.Y.Z - <headline>" --notes-file <notes.md>`, notes structured like the previous ones (What's New by section, Installation)

## Important Notes

- All source code must be in English
- Theme is published as `@gravitek/slidev-theme-gravitek` on npm
- Node.js >=22.12.0 required (Slidev 53)
- Users install via frontmatter: `theme: @gravitek/slidev-theme-gravitek`

## Dependencies

- `.npmrc` sets `minimum-release-age=20160`: pnpm only installs versions published at least two weeks ago.
- Every audit finding comes through `@slidev/cli`, a dev dependency (the published theme only depends on `@slidev/types`). `pnpm.overrides` in `package.json` lifts what can be lifted within that rule.
- Still open on 2026-12-04, to revisit once the fixes are two weeks old: `cross-spawn` 7.1.0, `terser` 5.51.3, `dompurify` 3.5.0. `glob` 13 / `minimatch` 11 need a major bump that `workbox-build` (Slidev's PWA plugin) does not accept yet.
