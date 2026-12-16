import { acceptHMRUpdate, defineStore } from "pinia"
import type { Message, Server, OrbitError, ChannelInfo, Channel } from "core/types"
import { computed, ref, shallowRef } from "vue"
import { usePlatform } from "platform"
import { useUserStore } from "./user"
import { useAppStateStore } from "./app-state"
import { searchString } from "@dolanske/vui"

export interface IrcChannels {
  joined: Channel[]
  available: ChannelInfo[]
}

export type ServerWithGroupedChannels = Server & {
  groupedChannels: IrcChannels
}

/**
 * Global store handling all IRC data and hands it to the UI for consumption.
 */
export const useIrcStore = defineStore("irc", () => {
  const user = useUserStore()
  const app = useAppStateStore()
  const { irc } = usePlatform()
  const initialized = shallowRef(false)

  // Holds reference to server metadata
  const serverData = ref<Map<number, Server>>(new Map())
  const serverChannels = ref<Map<number, IrcChannels>>(new Map())
  const serverMessages = ref<Map<string, Message[]>>(new Map())

  const messageIds = new Map<string, Set<string>>()

  /**
   * Returns the servers including their group (joined/available) channels.
   * Because the state is in a class, we have to convert it to a plain object.
   * So none of the methods on the server & channel objects should be used.
   */
  const serversWithChannels = computed(() => {
    return [...serverData.value.values()].map((server) => {
      return {
        ...server,
        groupedChannels: serverChannels.value.get(server.id),
      }
    }) as ServerWithGroupedChannels[]
  })

  function getServerWithChannels(serverId: number) {
    return serversWithChannels.value.find((server) => server.id === serverId)
  }

  function filterServersWithChannels(search: string) {
    if (!search) return serversWithChannels.value

    return serversWithChannels.value.map((server) => {
      return {
        ...server,
        groupedChannels: {
          joined: server.groupedChannels.joined.filter((channel) => searchString(channel.metadata.name, search)),
          available: server.groupedChannels.available.filter((channel) => searchString(channel.name, search)),
        },
      }
    }) as ServerWithGroupedChannels[]
  }

  /**
   * Initializes empty server datasets and fetches available (unjoined channels)
   *
   * TODO: Sessions are lost on page reload, because the web core keeps
   * connections in memory only. Once the rust backend persists servers & joined
   * channels and restores them in `initialize_orbit`, this needs to handle
   * already-connected servers:
   * - Populate `joined` (and `serverMessages` backlog) from `server.channels`
   *   instead of starting with an empty list
   * - Skip `serverSignInAnonymous` when the connection is already registered
   *   (aka `server.me` is set)
   * - Decide where nick/account name live for reconnects (rust or user store)
   */
  async function initializeServer(server: Server) {
    serverData.value.set(server.id, server)
    serverChannels.value.set(server.id, { joined: [], available: [] })

    try {
      await irc.serverSignInAnonymous(server.id, user.me.displayName, user.me.accountName, user.me.accountName)
      await irc.serverChannelList(server.id).then((channels) => {
        const data = serverChannels.value.get(server.id)
        if (!data) return
        data.available = channels.sort(sortAvailableChannels)
      })

      registerServerEvents(server.id)
    } catch (e) {
      console.error("Error when initializing server", e as OrbitError)
    }
  }

  /**
   * Every global store ships with an init function which is always called in
   * the `createOrbitApp` and nowhere else. Takes in the initial dataset
   * returned by the IRC/Depot/etc servers.
   */
  async function init(servers: Server[]) {
    // Initialize servers
    await Promise.allSettled(servers.map(initializeServer))
    initialized.value = true
  }

  /**
   * Connects to the server address
   *
   * By default it does not connect to any channels. Instead it fetches all
   * unjoined channels and users get to choose the first one they join in the UI.
   */
  async function serverConnect(url: string) {
    try {
      const state = await irc.serverConnect(url)
      await initializeServer(state)
      return state
    } catch (e) {
      console.error("Error connecting to a server", e as OrbitError)
      // Rethrow for ServerConnectDialog to show proper error UI
      throw e
    }
  }

  function registerServerEvents(serverId: number) {
    // Runs whenever some dataset on the server object changes
    void irc.serverOnData(serverId, (event) => {
      if (event.tag === "Message") {
        insertMessage(serverId, event.value.channel, event.value.message)
      } else if (event.tag === "UserList") {
        const affected = getServerChannel(serverId, event.value.channel)
        if (!affected) return
        affected.users = event.value.users
      } else if (event.tag === "React") {
        console.log("Received reaction", event.value)
      } else {
        console.log("=====")
        console.log("Received unknown dataset", event)
      }
    })

    // Leaving server - clean up state
    void irc.serverOnDisconnect(serverId, (reason) => {
      console.log("Disconnected", reason)
      serverData.value.delete(serverId)
    })

    void irc.serverOnError(serverId, (error) => {
      app.ircErrors.push(error)
    })
  }

  function getServerState(serverId: number) {
    return serverData.value.get(serverId)
  }

  function getChannelMessages(serverId: number, channelId: string) {
    const messageKey = getKey(serverId, channelId)
    return serverMessages.value.get(messageKey)
  }

  function getServerChannels(serverId: number) {
    return serverChannels.value.get(serverId)
  }

  function getServerChannel(serverId: number, channelId: string) {
    return serverChannels.value.get(serverId)?.joined.find((channel) => channel.metadata.name === channelId)
  }

  async function requestScrollback(serverId: number, channelId: string) {
    const messageId = getKey(serverId, channelId)

    try {
      const oldestId = serverMessages.value.get(messageId)?.[0]
      if (!oldestId) return

      const history = await irc.channelHistoryBefore(serverId, channelId, oldestId.metadata.msgid)
      if (!history) return

      insertMessage(serverId, channelId, history.messages)
    } catch (e: unknown) {
      console.error("Error when requesting scrollback", e as OrbitError)
    }
  }

  /**
   * Inserts, sorts and dedups messages
   */
  function insertMessage(serverId: number, channelId: string, messages: Message | Message[]) {
    const key = getKey(serverId, channelId)
    const existing = serverMessages.value.get(key)

    if (!messageIds.get(key)) {
      messageIds.set(key, new Set(existing?.map((m) => m.metadata.msgid) ?? []))
    }

    const batch = Array.isArray(messages) ? messages : [messages]
    const storedIds = messageIds.get(key)!

    // Dedup & sort new messages
    const fresh: Message[] = []

    for (const msg of batch) {
      const id = msg.metadata.msgid

      if (storedIds.has(id)) {
        continue
      }

      fresh.push(msg)
      storedIds.add(id)
    }

    // Abort if fresh is empty (all our duplicate)
    if (fresh.length === 0) {
      return
    }

    // If no server messages exist, initialize it. Returning it right after
    // preserves reactive proxies so any push/splice will propagate to the Map
    if (!existing) {
      serverMessages.value.set(key, [])
    }

    const storedArr = serverMessages.value.get(key)!

    fresh.sort((a, b) => a.metadata.server_time - b.metadata.server_time)

    // Message insertion
    // 1. Check whether the first message is newer than anything already stored
    if (storedArr.length === 0 || fresh[0].metadata.server_time >= storedArr[storedArr.length - 1].metadata.server_time) {
      storedArr.push(...fresh)
    }
    // Check whether the oldest new message is older than first stored one
    else if (fresh[fresh.length - 1].metadata.server_time <= storedArr[0].metadata.server_time) {
      storedArr.unshift(...fresh)
    } else {
      // Expensive. Iterate over incoming messages and insert them at the
      // correct server_time position. This is done via a binary search.
      // LLM Disclosure: while this code was not generated by a clanker, it was
      // written with its guidance
      for (const msg of fresh) {
        const time = msg.metadata.server_time
        let low = 0
        let high = storedArr.length

        while (low < high) {
          const mid = (low + high) >>> 1
          if (storedArr[mid].metadata.server_time <= time) {
            low = mid + 1
          } else {
            high = mid
          }
        }

        storedArr.splice(low, 0, msg)
      }
    }
  }

  /**
   * Joins a channel in an existing server
   */
  async function channelJoin(serverId: number, channelId: string) {
    try {
      const channels = serverChannels.value.get(serverId)
      if (!channels) return
      const data = await irc.channelJoin(serverId, channelId)
      if (!data) return

      // Add channel to joined, remove it from available
      channels.joined.push(data)
      channels.joined.sort(sortJoinedChannels)
      channels.available = channels.available.filter((item) => item.name !== data.metadata.name)

      insertMessage(serverId, channelId, data.messages)
    } catch (e) {
      console.error("Error when joining channel", e as OrbitError)
    }
  }

  /**
   * Leaves a channel and removes all of its stored information
   */
  async function channelLeave(serverId: number, channelId: string) {
    await irc.channelLeave(serverId, channelId)
    const channels = serverChannels.value.get(serverId)
    if (!channels) return

    const index = channels.joined.findIndex((c) => c.metadata.name === channelId)
    const [removed] = channels.joined.splice(index, 1)

    // Joined channels is a `Channel` interface while available is `ChannelInfo`
    // so we gotta convert it manually here
    channels.available.push({
      name: removed.metadata.name,
      topic: removed.metadata.topic,
      user_count: removed.users.length,
    })

    channels.available.sort(sortAvailableChannels)

    const key = getKey(serverId, channelId)
    serverMessages.value.delete(key)
    messageIds.delete(key)
  }

  /**
   * Sends a message in an irc channel
   */
  async function sendMessage(serverId: number, channelId: string, message: string, replyId?: string) {
    try {
      await irc.channelSendMessage(serverId, channelId, message, replyId)
    } catch (e) {
      console.error("Error sending a message", e as OrbitError)
    }
  }

  return {
    init,
    serverConnect,
    channelJoin,
    channelLeave,
    sendMessage,
    initialized,
    serverData,
    getServerState,
    getChannelMessages,
    getServerChannels,
    getServerChannel,
    requestScrollback,
    serverChannels,
    serverMessages,

    // Servers containing channels list & filtering
    serversWithChannels,
    getServerWithChannels,
    filterServersWithChannels,
  }
})

// Helpers

function sortAvailableChannels(a: ChannelInfo, b: ChannelInfo) {
  return a.name.toLowerCase().localeCompare(b.name.toLowerCase())
}

function sortJoinedChannels(a: Channel, b: Channel) {
  return a.metadata.name.toLowerCase().localeCompare(b.metadata.name.toLowerCase())
}

function getKey(serverId: number, channelId: string) {
  return `${serverId}:${channelId}`
}

// Dev only, ensures store persistence between hot reloads
if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useIrcStore, import.meta.hot))
}
