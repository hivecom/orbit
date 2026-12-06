// Matches an URL against a list of providers. Matches get rendered in an iframe.
// REVIEW: should links and their results be cached? no clue what perf
// implications there are atm tho

export interface Embed {
  provider: string
  src: string
  aspectRatio?: string
  height?: number
}

export interface EmbedOptions {
  // Twitch embed requires hostname list to properly embed.
  // Defaults to [location.hostname]
  twitchParent?: string[]
}

// TODO: to enable BSKY, build() must be async

type Built = Omit<Embed, "provider"> | null

interface Provider {
  name: string
  re: RegExp
  // build: (match: RegExpMatchArray, url: URL, opts: EmbedOptions) => Built | Promise<Built>
  build: (match: RegExpMatchArray, url: URL, opts: EmbedOptions) => Built
}

const VIDEO = "16 / 9"
const PORTRAIT = "9 / 16"

// LLM Disclosure: provider regex & build methods were generated using claude -
// then manually improved & cleaned up
export const providers: Provider[] = [
  {
    name: "youtube",
    re: /^(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/,
    build: ([, id], url) => {
      const t = url.searchParams.get("t")
      return {
        src: `https://www.youtube-nocookie.com/embed/${id}${t ? `?start=${t}` : ""}`,
        aspectRatio: url.pathname.startsWith("/shorts/") ? PORTRAIT : VIDEO,
      }
    },
  },
  {
    name: "vimeo",
    re: /^(?:player\.)?vimeo\.com\/(?:video\/|channels\/[\w-]+\/|groups\/[\w-]+\/videos\/)?(\d+)(?:\/(\w+))?/,
    build: ([, id, hash], url) => {
      const h = hash ?? url.searchParams.get("h")
      return { src: `https://player.vimeo.com/video/${id}${h ? `?h=${h}` : ""}`, aspectRatio: VIDEO }
    },
  },
  {
    name: "loom",
    re: /^loom\.com\/(?:share|embed)\/(\w+)/,
    build: ([, id]) => ({ src: `https://www.loom.com/embed/${id}`, aspectRatio: VIDEO }),
  },
  {
    name: "tiktok",
    re: /^tiktok\.com\/(?:@[\w.-]+\/video\/|player\/v1\/|embed\/(?:v2\/)?)(\d+)/,
    build: ([, id]) => ({ src: `https://www.tiktok.com/player/v1/${id}`, aspectRatio: PORTRAIT }),
  },
  {
    name: "twitch",
    re: /^(?:clips\.twitch\.tv\/([\w-]+)|twitch\.tv\/(?:\w+\/clip\/([\w-]+)|videos\/(\d+)|(\w+)\/?(?:\?|$)))/,
    build: ([, clipHostSlug, channelClipSlug, video, channel], _url, opts) => {
      const parents = opts.twitchParent ?? (typeof location !== "undefined" ? [location.hostname] : [])

      if (!parents.length) {
        console.error("Twitch embeds need opts.twitchParent (no location.hostname here)")
        return null
      }

      const parent = parents.map((p) => `parent=${encodeURIComponent(p)}`).join("&")
      const clip = clipHostSlug ?? channelClipSlug

      return {
        src: clip ? `https://clips.twitch.tv/embed?clip=${clip}&${parent}` : `https://player.twitch.tv/?${video ? `video=v${video}` : `channel=${channel}`}&${parent}`,
        aspectRatio: VIDEO,
      }
    },
  },
  // https://open.spotify.com/album/21ptF8k5wy0X0KEf1xmsUD?si=zAfakI96TgeRbxhSVRN-Hg
  {
    name: "spotify",
    re: /^open\.spotify\.com\/(?:intl-[\w-]+\/)?(track|album|playlist|artist|episode|show)\/(\w+)/,
    build: ([, type, id]) => ({
      src: `https://open.spotify.com/embed/${type}/${id}`,
      height: type === "track" || type === "episode" ? 152 : 352,
    }),
  },
  {
    name: "soundcloud",
    re: /^soundcloud\.com\/[\w-]+\/(sets\/)?[\w-]+/,
    build: ([, isSet], url) => ({
      src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(`https://soundcloud.com${url.pathname}`)}`,
      height: isSet ? 450 : 166,
    }),
  },
  {
    name: "apple-music",
    re: /^music\.apple\.com\/(.+)/,
    build: ([, rest], url) => ({
      src: `https://embed.music.apple.com/${rest}`,
      height: url.searchParams.has("i") || url.pathname.includes("/song/") ? 175 : 450,
    }),
  },
  {
    name: "codepen",
    re: /^codepen\.io\/([\w-]+)\/(?:pen|full|details|embed)\/(\w+)/,
    build: ([, user, id]) => ({ src: `https://codepen.io/${user}/embed/${id}?default-tab=result`, height: 400 }),
  },
  {
    name: "codesandbox",
    re: /^codesandbox\.io\/(?:s|embed)\/([\w-]+)/,
    build: ([, id]) => ({ src: `https://codesandbox.io/embed/${id}`, height: 500 }),
  },
  {
    name: "codesandbox",
    re: /^codesandbox\.io\/p\//,
    build: (_m, url) => ({ src: url.href, height: 500 }),
  },
  {
    name: "stackblitz",
    re: /^stackblitz\.com\/(?:edit|github)\//,
    build: (_m, url) => {
      const u = new URL(url)
      u.searchParams.set("embed", "1")
      return { src: u.href, height: 500 }
    },
  },
  {
    name: "jsfiddle",
    re: /^jsfiddle\.net\/((?:[\w-]+\/)?\w+(?:\/\d+)?)\/?(?:\?|$)/,
    build: ([, path]) => ({ src: `https://jsfiddle.net/${path}/embedded/`, height: 400 }),
  },
  {
    name: "google-docs",
    re: /^docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([\w-]+)/,
    build: ([, type, id]) => ({
      src: `https://docs.google.com/${type}/d/${id}/preview`,
      ...(type === "presentation" ? { aspectRatio: VIDEO } : { height: 600 }),
    }),
  },
  {
    name: "x",
    re: /^(?:twitter|x)\.com\/\w+\/status(?:es)?\/(\d+)/,
    build: ([, id]) => ({ src: `https://platform.twitter.com/embed/Tweet.html?id=${id}`, height: 482 }),
  },
  {
    name: "instagram",
    re: /^instagram\.com\/(?:[\w.]+\/)?(p|reel|tv)\/([\w-]+)/,
    build: ([, type, code]) => ({ src: `https://www.instagram.com/${type}/${code}/embed`, height: 600 }),
  },
  // {
  //   name: "bluesky",
  //   re: /^bsky\.app\/profile\/([^/]+)\/post\/(\w+)/,
  //   build: async ([, actor, rkey]) => {
  //     let did = actor!
  //     if (!did.startsWith("did:")) {
  //       const res = await fetch(`https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle?handle=${encodeURIComponent(did)}`)
  //       if (!res.ok) {
  //         console.error(`Bluesky handle lookup failed for ${did}: ${res.status}`)
  //         return null
  //       }
  //       did = ((await res.json()) as { did: string }).did
  //     }
  //     return { src: `https://embed.bsky.app/embed/${did}/app.bsky.feed.post/${rkey}`, height: 400 }
  //   },
  // },
  {
    name: "giphy",
    re: /^giphy\.com\/(?:gifs|embed)\/(?:[\w-]+-)?([a-zA-Z0-9]+)/,
    build: ([, id]) => ({ src: `https://giphy.com/embed/${id}` }),
  },
  {
    name: "mastodon",
    re: /^[\w.-]+\/@[\w.]+\/(\d{6,})\/?(?:\?|$)/,
    build: (_m, url) => ({ src: `${url.origin}${url.pathname.replace(/\/$/, "")}/embed`, height: 400 }),
  },
]

export function getEmbed(input: string, opts: EmbedOptions = {}): Embed | null {
  const url = new URL(input)

  // Do not trust non secure links. UI will also display a warning when clicking those
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null
  }

  const target = url.hostname.replace(/^(?:www|m|mobile)\./, "") + url.pathname + url.search

  for (const p of providers) {
    const m = target.match(p.re)
    if (!m) continue

    // Build can crash with wrong options or some unknown error. In those cases
    // just ignore the result and the parser will simply render a link
    const result = p.build(m, url, opts)

    if (!result) {
      return null
    }

    return { provider: p.name, ...result }
  }

  return null
}
