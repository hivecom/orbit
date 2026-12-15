import { defineConfig } from "vite-plus"
import vue from "@vitejs/plugin-vue"
import Icons from "unplugin-icons/vite"
import IconsResolver from "unplugin-icons/resolver"
import Components from "unplugin-vue-components/vite"

// https://vite.dev/config/
// @ts-ignore
export default defineConfig({
  plugins: [
    vue(),
    // Icons are used as <i-solar-*> / <i-ph-*> tags, see "UI conventions" in the root README
    Components({ dirs: [], dts: "src/components.d.ts", resolvers: [IconsResolver({ prefix: "i", enabledCollections: ["solar", "ph"] })] }) as any,
    Icons({ compiler: "vue3" }) as any,
  ],
  test: {
    // Vitest v4 compatibility: preserve mock call history.
    // Remove after tests no longer rely on calls from setup or earlier tests.
    // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
    // https://vitest.dev/guide/migration/#clearmocks-is-enabled-by-default
    clearMocks: false,
    environment: "jsdom",
  },
})
