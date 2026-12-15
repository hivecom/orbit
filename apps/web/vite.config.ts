import { defineConfig } from "vite-plus"
import vue from "@vitejs/plugin-vue"
import Icons from "unplugin-icons/vite"
import IconsResolver from "unplugin-icons/resolver"
import Components from "unplugin-vue-components/vite"

// https://vite.dev/config/
export default defineConfig({
  // Pages serves the prototype branch out of /prototype/ on orbit.talk, so CD
  // sets this for that build only. Everything else builds at the root.
  base: process.env.ORBIT_WEB_BASE ?? "/",
  plugins: [
    vue(),
    Components({
      dirs: [],
      dts: "../../packages/app/src/components.d.ts",
      resolvers: [IconsResolver({ prefix: "i", enabledCollections: ["solar", "ph"] })],
    }) as any,
    Icons({ compiler: "vue3" }) as any,
  ],
  server: { port: 3000 },
})
