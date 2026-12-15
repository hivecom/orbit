import { acceptHMRUpdate, defineStore } from "pinia"
import { reactive, shallowRef, watch } from "vue"
import { USER_STORAGE_KEY } from "../lib/constants"

/**
 * User related data
 */
export const useUserStore = defineStore("user", () => {
  const initialized = shallowRef(false)
  const me = reactive({
    accountName: "",
    displayName: "",
    password: "",
  })

  // Persist names whenever they change
  watch(
    () => [me.accountName, me.displayName] as const,
    ([accountName, displayName]) => {
      try {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify({ accountName, displayName }))
      } catch {}
    },
  )

  /**
   * Every global store ships with an init function which is always called in
   * the `createOrbitApp` and nowhere else. Takes in the initial dataset
   * returned by the IRC/Depot/etc servers.
   */
  function init() {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY)
      const parsed = raw ? JSON.parse(raw) : null
      if (parsed?.accountName && parsed?.displayName) {
        me.accountName = parsed.accountName
        me.displayName = parsed.displayName
      }
    } catch {}

    initialized.value = true
  }

  function signIn(accountName: string, displayName: string, password: string) {
    Object.assign(me, {
      accountName,
      displayName,
      password,
    })
  }

  return {
    init,
    initialized,
    me,
    signIn,
  }
})

// Dev only, ensures store persistence between hot reloads
if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useUserStore, import.meta.hot))
}
