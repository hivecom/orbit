import { defineConfig } from "vite-plus"
import vue from "@vitejs/plugin-vue"

// https://vite.dev/config/
// @ts-ignore
export default defineConfig({
  plugins: [vue()],
  test: {
    // Vitest v4 compatibility: preserve mock call history.
    // Remove after tests no longer rely on calls from setup or earlier tests.
    // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
    // https://vitest.dev/guide/migration/#clearmocks-is-enabled-by-default
    clearMocks: false,
    environment: "jsdom",
  },
})
