<script setup lang="ts">
/**
 * InsightBox - A reusable component for displaying highlighted information blocks
 *
 * Colours come from the Gravitek tokens (styles/tokens.css), so the box adapts
 * to light and dark slides.
 *
 * Props:
 * - type: 'info' | 'tip' | 'warning' | 'danger' - Changes the color scheme
 * - icon: string - Optional custom icon text (replaces the default icon)
 */

interface Props {
  type?: "info" | "tip" | "warning" | "danger";
  icon?: string;
}

const props = withDefaults(defineProps<Props>(), {
  type: "tip",
});
</script>

<template>
  <div class="g-insight" :class="`g-insight--${props.type}`">
    <span class="g-insight__icon" aria-hidden="true">
      <template v-if="props.icon">{{ props.icon }}</template>
      <carbon:information v-else-if="props.type === 'info'" />
      <carbon:idea v-else-if="props.type === 'tip'" />
      <carbon:warning-alt v-else-if="props.type === 'warning'" />
      <carbon:error v-else />
    </span>
    <div class="g-insight__body">
      <slot />
    </div>
  </div>
</template>

<style>
.g-insight {
  display: flex;
  gap: 0.6rem;
  align-items: flex-start;
  margin-top: 1.5rem;
  padding: 0.75rem 1rem;
  border-radius: var(--g-radius-md);
  border: 1px solid var(--g-insight-accent);
  background: var(--g-insight-bg);
  color: var(--g-ink);
  font-size: 0.75rem;
  line-height: 1.5;
}
.g-insight__icon {
  flex: none;
  color: var(--g-insight-accent);
  font-size: 1rem;
  line-height: 1.1rem;
}
.g-insight__body > :first-child {
  margin-top: 0;
}
.g-insight__body > :last-child {
  margin-bottom: 0;
}
.g-insight--tip {
  --g-insight-accent: var(--g-green-text);
  --g-insight-bg: var(--g-green-bg);
}
.g-insight--info {
  --g-insight-accent: var(--g-cyan-text);
  --g-insight-bg: var(--g-cyan-bg);
}
.g-insight--warning {
  --g-insight-accent: var(--g-amber-text);
  --g-insight-bg: var(--g-amber-bg);
}
.g-insight--danger {
  --g-insight-accent: var(--g-danger);
  --g-insight-bg: var(--g-danger-bg);
}
</style>
