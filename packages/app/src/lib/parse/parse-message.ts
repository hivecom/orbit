import DOMPurify from "dompurify"
import { h, ref, useId, type VNode } from "vue"
import ChatImage from "../../components/shared/chat/ChatImage.vue"
import ChatExternalLink from "../../components/shared/chat/ChatExternalLink.vue"
import ChatMention from "../../components/shared/chat/ChatMention.vue"
import type { Channel } from "core/types"
import { useUserStore } from "../../stores/user.ts"
import type { ServerWithGroupedChannels } from "../../stores/irc.ts"
import ChatChannel from "../../components/shared/chat/ChatChannel.vue"
import { getEmbed } from "./embed-providers.ts"
import ChatEmbed from "../../components/shared/chat/ChatEmbed.vue"
import { useConfigStore } from "../../stores/config.ts"

export const ALLOWED_TAGS = ["a", "b", "blockquote", "br", "code", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "i", "img", "li", "ol", "p", "pre", "strong", "sub", "sup", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul"]
export const ALLOWED_ATTR = ["href", "title", "colspan", "rowspan", "dir", "class"]

type Child = VNode | string

interface RuleContext {
  galleryId: string
  channel: Channel
  server: ServerWithGroupedChannels
}

interface Rule {
  pattern: RegExp
  render: (match: RegExpMatchArray, ctx: RuleContext) => Child
}

const rules: Rule[] = [
  {
    pattern: /(?<!["'=])\bhttps?:\/\/[^\s<>"'`]+(?<![.,;:!?)\]}'"])/gi,
    render: (match, { galleryId }) => parseUrlNode(match[0], galleryId),
  },
  {
    pattern: /(?<![\w@])@[a-z0-9_]{2,32}\b/gi,
    render: (match, { channel }) => parseMentionNode(match[0], channel),
  },
  {
    pattern: /(?<![\w#])#[a-z0-9_]{2,32}\b/gi,
    render: (match, { server }) => parseChannelNode(match[0], server),
  },
]

// TODO: To highlight something manually, we can create a new rule and provide user config inputs

// function highlightRule(words: string[]): Rule | null {
//   if (!words.length) return null
//   const alt = words.map(escapeRegExp).sort((a, b) => b.length - a.length).join('|')
//   return {
//     pattern: new RegExp(`(?<!\\w)(?:${alt})(?!\\w)`, 'gi'),
//     render: (m) => highlightToNode(m[0]),
//   }
// }

/**
 * Parser is used to convert chunks of plain irc messages into interactive UI
 * elements. Such as links, embed images or mentions. If messag does not contain
 * any URLs or flagged elements, string goes out. Otherwise a vue render functions
 * render components in their place
 */

interface Hit {
  start: number
  end: number
  priority: number
  match: RegExpMatchArray
  rule: Rule
}

// Splits string into either plain text nodes or parsed vue components
function splitAndAssignComponents(text: string, server: ServerWithGroupedChannels, channel: Channel): Child[] {
  const ctx: RuleContext = {
    // Create an id for all images within a single message. Now, when gallery
    // modal is open, we can collect the images (1-n <img> elements) and get their
    // src to create a gallery
    galleryId: useId(),
    channel,
    server,
  }

  // Collect rule hits. Preserve their priority in case two rules match the
  // exact same string (shouldn't happen)
  const hits: Hit[] = []

  rules.forEach((rule, priority) => {
    for (const match of text.matchAll(rule.pattern)) {
      hits.push({
        start: match.index,
        end: match.index + match[0].length,
        priority,
        match,
        rule,
      })
    }
  })

  hits.sort((a, b) => a.start - b.start || b.end - a.end || a.priority - b.priority)

  // The pieces array is directly consumed by the front-end. It contains either
  // a string or the matched component that will be displayed in the chat
  const pieces: Child[] = []
  let last = 0

  // Splits string into pieces based on the rule hits
  for (const hit of hits) {
    if (hit.start < last) continue
    if (hit.start > last) pieces.push(text.slice(last, hit.start))
    pieces.push(hit.rule.render(hit.match, ctx))
    last = hit.end
  }

  if (last < text.length) pieces.push(text.slice(last))

  return pieces
}

// Sanitizes the message. Return it as a node hierarchy that is then walked and
// parsed based on if the node is just text node or not
export function parseMessage(text: string | null, server: ServerWithGroupedChannels, channel: Channel): Child[] {
  if (!text) return []

  const sanitized = DOMPurify.sanitize(text, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
  })

  return splitAndAssignComponents(sanitized, server, channel)
}

/**
 * Individual parsing functions
 */

const RGX_IMAGE = /(gif|jpe?g|tiff?|png|webp|bmp)$/i
const RGX_VIDEO = /(mp4|webpm)$/i
const RGX_AUDIO = /(mp3|wav|ogg)$/i

// Converts URL into components based on the file extension. If links pass
// through, they're checked against a list of general embed providers
function parseUrlNode(url: string, galleryId: string): Child {
  // If a link to an orbit server/channel/voice is pasted as a full URL, we should format them
  // and treat them the same as if someone pasted them as `#chanel` etc.
  // TODO: [internal] server links
  // TODO: [internal] voice links
  // TODO: [internal] channel links
  if (RGX_IMAGE.test(url)) {
    // Append a gallery id to all images within a gallery
    return h(ChatImage, { src: url, "data-gallery-id": galleryId })
  }

  // TODO: style better
  if (RGX_AUDIO.test(url)) {
    return h("audio", { controls: true, src: url })
  }

  // TODO: style better
  const video = url.match(RGX_VIDEO)
  if (video) {
    return h("video", { controls: true }, [h("source", { src: url, type: `video/${video[0]}` })])
  }

  // Iterate over generic embed provider list and embed those manually
  const embed = getEmbed(url)
  const config = useConfigStore()

  if (embed && config.options.appearance_chat_embed_enabled) {
    return h(ChatEmbed, { embed })
  }

  // Default back to <a /> if link was not caught or doesn't have a custom
  // component assosicated to it yet
  return h(ChatExternalLink, { href: url }, () => url)
}

function parseMentionNode(raw: string, channel: Channel): Child {
  const parsedUsername = raw.slice(1)
  const found = channel.users.find((u) => u.nickname === parsedUsername)

  // User not in user list, return just text
  if (!found) return raw

  const user = useUserStore()

  let isMe = false
  if (found.nickname === user.me.displayName || found.nickname === user.me.accountName) {
    isMe = true
  }

  return h(ChatMention, { class: isMe ? "is-me" : undefined }, () => raw)
}

function parseChannelNode(raw: string, server: ServerWithGroupedChannels): Child {
  const foundAvailable = server.groupedChannels.available.find((channel) => channel.name === raw)
  if (foundAvailable) {
    return h(ChatChannel, { serverId: server.id, channel: foundAvailable, joined: false }, () => raw)
  }

  const foundJoined = server.groupedChannels.joined.find((channel) => channel.metadata.name === raw)
  if (foundJoined) {
    return h(
      ChatChannel,
      {
        serverId: server.id,
        channel: {
          name: foundJoined.metadata.name,
          topic: foundJoined.metadata.topic,
          user_count: foundJoined.users.length,
        },
        joined: true,
      },
      () => raw,
    )
  }

  return raw
}

/**
 * Track opened modal handlers for links / images etc. The idea is to ship
 * global components so that message components do _not_ embed and import any
 * components themselves
 */
interface MessageModal {
  type: "img" | "link" | "channel"
  data: any
}

export const messageModalState = ref<MessageModal | null>(null)

export function openMsgModal(type: MessageModal["type"], data: MessageModal["data"]) {
  messageModalState.value = { type, data }
}

export function closeMsgModal() {
  messageModalState.value = null
}

export function isMsgActive(type: MessageModal["type"]) {
  return !!(messageModalState.value && messageModalState.value.type === type && !!messageModalState.value.data)
}
