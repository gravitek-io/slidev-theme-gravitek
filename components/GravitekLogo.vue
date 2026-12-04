<script setup lang="ts">
/**
 * GravitekLogo - The Gravitek logo, switching to the white version on dark slides.
 *
 * Both versions are rendered; CSS shows the one that matches the context:
 * light by default, white under `html.dark` or a slide with `class: g-dark`,
 * light again under `class: g-light`. Set `dark` to force the white version.
 *
 * Props:
 * - variant: 'full' | 'mark' - Full logo with wordmark, or the mark alone
 * - dark: boolean - Force the white version (for places outside the slide layout)
 */
import fullBlack from "../public/gravitek-full.svg?url";
import fullWhite from "../public/gravitek-full-white.svg?url";
import markBlack from "../public/gravitek.svg?url";
import markWhite from "../public/gravitek-white.svg?url";

const props = withDefaults(
  defineProps<{ variant?: "full" | "mark"; dark?: boolean }>(),
  { variant: "full", dark: false },
);

const light = props.variant === "full" ? fullBlack : markBlack;
const white = props.variant === "full" ? fullWhite : markWhite;
</script>

<template>
  <span class="g-logo" :class="{ 'g-logo--forced-dark': props.dark }">
    <img :src="light" alt="Gravitek" class="g-logo__light" />
    <img :src="white" alt="" aria-hidden="true" class="g-logo__dark" />
  </span>
</template>

<style>
.g-logo {
  display: inline-flex;
}
.g-logo img {
  height: 100%;
  width: auto;
}
.g-logo__dark {
  display: none;
}
html.dark .g-logo__light,
.g-dark .g-logo__light,
.g-logo--forced-dark .g-logo__light {
  display: none;
}
html.dark .g-logo__dark,
.g-dark .g-logo__dark,
.g-logo--forced-dark .g-logo__dark {
  display: block;
}
html.dark .g-light .g-logo:not(.g-logo--forced-dark) .g-logo__light {
  display: block;
}
html.dark .g-light .g-logo:not(.g-logo--forced-dark) .g-logo__dark {
  display: none;
}
</style>
