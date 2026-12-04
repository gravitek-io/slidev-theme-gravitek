import { defineConfig, presetAttributify, presetUno } from "unocss";

export default defineConfig({
  presets: [presetAttributify(), presetUno()],
  shortcuts: {
    // Slide background and text follow the Gravitek tokens (white / hoodie slate)
    "bg-main": "bg-[var(--g-bg)]",
    "text-main": "text-[var(--g-ink)]",
  },
  theme: {
    colors: {
      // Gravitek brand colors. Fills only: for text, use the -text variants,
      // which keep 4.5:1 contrast in light and dark slides.
      gravitek: {
        primary: "#45BA6B",
        secondary: "#35454F",
        accent: "#A259FF",
        "primary-text": "var(--g-green-text)",
        "accent-text": "var(--g-purple-text)",
        muted: "var(--g-ink-muted)",
      },
    },
  },
});
