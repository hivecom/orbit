import { createApp, type Component } from "vue"
import { router } from "../router/router"
import { type Platform, PLATFORM_KEY } from "platform"
import { createPinia } from "pinia"
import { useIrcStore } from "../stores/irc"
import { useAppStateStore } from "../stores/app-state"
import { useUserStore } from "../stores/user"
import { useConfigStore } from "../stores/config"

/**
 * Creates the Orbit application and initializes the UI & connectors.
 *
 * @param root Root component
 * @param platform Platform adapter
 * @returns Vue application instance
 */
export async function createOrbitApp(root: Component<any, any, any, any, any>, platform: Platform) {
  const app = createApp(root)
  const pinia = createPinia()

  app.use(pinia)
  app.provide(PLATFORM_KEY, platform)

  // 1. run connector inititilization code
  // 2. pass returned data to the related stores and run their `init` functions.
  //    Each data holding store contains an init function which takes in the
  //    initial dataset and populates the state. After that, it registers a data
  //    update listener which will subsqeuently update all the state on change
  //    2.1 Handle server capabilities (TODO)

  await platform.irc
    .initialize()
    .then(async (servers) => {
      useUserStore().init()
      useConfigStore().init()
      await useIrcStore(pinia).init(servers)
    })
    .catch((e) => {
      const appState = useAppStateStore()
      console.error("Failed to initialize orbit", e)
      appState.globalError = "Failed to initialize Orbit. Check console for errors."
    })

  // 3. Setup router after initialization, cause window manager needs at least
  // one server to skip onboarding. Once router is installed it starts
  // immediately, hence we set it up _after_ we initialize orbit itself
  router.beforeEach((to) => {
    if (to.name === "RouteWindowManager" && useIrcStore(pinia).serverData.size === 0) {
      return { name: "RouteMain" }
    }
  })

  app.use(router)

  return app
}
