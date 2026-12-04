# slidev-theme-gravitek

[![NPM version](https://img.shields.io/npm/v/@gravitek/slidev-theme-gravitek?color=3AB9D4&label=)](https://www.npmjs.com/package/@gravitek/slidev-theme-gravitek)

A [Gravitek](https://gravitek.io) theme for [Slidev](https://github.com/slidevjs/slidev).

<!--
  Learn more about how to write a theme:
  https://sli.dev/guide/write-theme.html
--->

<!--
  run `npm run dev` to check out the slides for more details of how to start writing a theme
-->

<!--
  Put some screenshots here to demonstrate your theme

  Live demo: [...]
-->

## Install

Add the following frontmatter to your `slides.md`. Start Slidev then it will prompt you to install the theme automatically.

<pre><code>---
theme: <b>@gravitek/slidev-theme-gravitek</b>
---</code></pre>

Logos ship with the theme and are bundled by Vite, so no additional setup is required.

## Design system

The theme follows the Gravitek design system:

- **Colours**: brand green `#45BA6B` (primary), purple `#A259FF` (secondary), hoodie slate `#35454F` (brand dark). Every colour is a CSS variable in `styles/tokens.css` (`--g-*`).
- **Fonts**: Geist and Geist Mono (Google Fonts).
- **Light and dark**: light slides sit on white, dark slides on hoodie slate. Text colours switch to accessible variants (4.5:1 or more) in each mode.

### Dark mode

- Whole deck: set `colorSchema: dark` in the headmatter (or `light`, or leave the default `auto` to follow the viewer and the toggle).
- One slide: add `class: g-dark` to its frontmatter. Use `class: g-light` for a light slide in a dark deck.

The logo and the footer switch to their white versions automatically.

Learn more about [how to use a theme](https://sli.dev/guide/theme-addon#use-theme).

## Layouts

This theme provides the following layouts:

- **cover**: A cover slide layout for title slides.
- **default**: The default slide layout.
- **two-cols**: A two-column layout with customizable gap.
- **center**: A centered layout for titles or important messages.
- **section**: A layout for section slides with centered content.
- **section-and-image**: A layout for section slides with the image on the left and title on the right.
- **two-cols-top**: A two-column layout with content aligned to the top.

## Components

This theme provides the following components:

- **InsightBox**: A box to highlight insights or important information (`type`: `tip`, `info`, `warning`, `danger`).
- **FlowDiagram**: An animated architecture diagram in the Gravitek style: dashed zones, nodes, edges and particles coloured by flow type, one scenario per click.
- **GravitekLogo**: The logo, switching to its white version on dark slides (`variant`: `full` or `mark`).

### FlowDiagram

Describe the diagram as data (see `engine/types.ts`), placing zones and nodes by hand on a 1600 x 800 canvas, then step through the scenarios with clicks:

```md
---
clicks: 3 # number of scenarios minus one
---

<script setup>
import { enterpriseBrain } from './diagrams/enterprise-brain'
</script>

<FlowDiagram :data="enterpriseBrain" :step="$clicks" />
```

Without `step`, the scenarios play automatically (`interval`, default 6000 ms). Flow types and their colours: `pro` (green, human and pro data), `agent` (purple, agents and AI), `ingest` (cyan, ingestion jobs), `attention` (amber, personal or out-of-scope flows), `blocked` (coral, forbidden flows, drawn dashed with a cross). `diagrams/enterprise-brain.ts` is a complete example.

## Flow diagram engine

`FlowDiagram` is a thin wrapper around a framework-free engine (`engine/`), published compiled in `lib/engine/` so other tools (render scripts, plain web pages) use the very same renderer as the slides:

```js
import { applyLayout, mountFlow, renderSvg, validateDiagram } from "@gravitek/slidev-theme-gravitek/lib/engine/index.js";

// Animated, in a page: particles, autoplay or explicit steps
const flow = mountFlow(document.getElementById("diagram"), data, { interval: 5000 });
flow.setStep(2);

// Static: a standalone SVG file for one scenario (Node or browser).
// Particles become coloured edges with an arrow giving the direction.
const svg = renderSvg(data, { scenario: 2 });

// One manual layout per format (16:9 slide, 4:5 post, 1:1...)
const square = applyLayout(source, { width: 1080, height: 1080, nodes: { brain: { x: 540, y: 540 } /* ... */ } });
```

- `validateDiagram(data)` lists broken references (unknown nodes or edges, duplicate ids, unknown flow types).
- `applyLayout(source, layout)` takes positions, sizes, shorter labels and edge routing from a layout, and lists every unplaced element at once.
- `mountFlow(el, data, { clock: "manual", random: seededRandom(1) })` moves only through `advance(seconds)`: a capture script steps exactly one video frame at a time and gets the same frames on every run.
- Outside Slidev, the engine falls back to the token values of `styles/tokens.css` (a test keeps both in sync), and static SVG inlines them.

`pnpm demo` opens `examples/engine.html`, the example diagram rendered by the engine alone; `pnpm export:static` writes one SVG per scenario to `dist/static/enterprise-brain/`.

## Contributing

- Node.js 22.12 or later, `pnpm install`
- `pnpm test` to run the engine unit tests, `pnpm typecheck` to type-check it
- `npm run dev` to start theme preview of `example.md`
- Edit the `example.md` and style to see the changes
- `npm run export` to generate the preview PDF
- `npm run screenshot` to generate the preview PNG
