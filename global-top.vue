<script setup lang="ts">
import { computed } from "vue";
import { useSlideContext } from "@slidev/client";

const { $slidev } = useSlideContext();

// Hide footer on cover layouts
const showFooter = computed(() => {
  const layout = $slidev.nav.currentLayout;
  return layout !== "cover" && layout !== "cover-and-image";
});

// The footer sits outside the slide layout, so it reads the current slide's
// `class` frontmatter to follow per-slide `g-dark` / `g-light`.
const slideClass = computed(() => {
  const cls = $slidev.nav.currentSlideRoute?.meta?.slide?.frontmatter?.class;
  const list = Array.isArray(cls) ? cls.join(" ") : String(cls ?? "");
  if (/\bg-dark\b/.test(list)) return "g-dark";
  if (/\bg-light\b/.test(list)) return "g-light";
  return "";
});
</script>

<template>
  <!-- Rendered above the slides (global-top) so slide backgrounds never hide it -->
  <!-- Footer appears on all slides except cover layouts -->
  <footer
    v-if="showFooter"
    :class="slideClass"
    class="g-footer absolute bottom-0 left-0 right-0 px-4 py-2 flex justify-between items-center text-sm"
  >
    <!-- Left: Gravitek logo -->
    <GravitekLogo class="h-5" />

    <!-- Right: Presentation title -->
    <div class="text-xs">
      {{ $slidev.configs.title || "Formation" }}
    </div>
  </footer>
</template>

<style scoped>
.g-footer {
  pointer-events: none;
  color: var(--g-ink-muted);
  opacity: 0.75;
  background: transparent;
}
</style>
