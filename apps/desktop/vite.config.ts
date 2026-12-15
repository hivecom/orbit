import { fileURLToPath, URL } from "node:url"
import { defineConfig } from "vite-plus"
import vue from "@vitejs/plugin-vue"
import vueDevTools from "vite-plugin-vue-devtools"
import Icons from "unplugin-icons/vite"
import IconsResolver from "unplugin-icons/resolver"
import Components from "unplugin-vue-components/vite"
import { lazyPlugins } from "vite-plus"

// https://vite.dev/config/
// @ts-ignore
export default defineConfig({
  fmt: {
    semi: false,
    singleQuote: true,
  },
  // @ts-ignore
  plugins: lazyPlugins(() => [
    vue(),
    // Icons are used as <i-solar-*> / <i-ph-*> tags, see "UI conventions" in the root README
    Components({
      dirs: [],
      dts: "../../packages/app/src/components.d.ts",
      resolvers: [IconsResolver({ prefix: "i", enabledCollections: ["solar", "ph"] })],
    }) as any,
    Icons({ compiler: "vue3" }) as any,
    vueDevTools(),
  ]),
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
})
