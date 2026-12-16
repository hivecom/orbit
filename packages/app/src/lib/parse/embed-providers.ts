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

// Providers which need a network request to build the iframe src (short links,
// handle lookups) are resolved lazily by the embed component
export interface PendingEmbed {
  provider: string
  resolve: () => Promise<Embed | null>
}

type Built = Omit<Embed, "provider"> | null

// Providers either `build` the embed synchronously, or `resolve` it with a
// network request. Resolving only runs once the embed component is mounted
type Provider = {
  name: string
  re: RegExp
} & (
  | { build: (match: RegExpMatchArray, url: URL, opts: EmbedOptions) => Built }
  | { resolve: (match: RegExpMatchArray, url: URL, opts: EmbedOptions) => Promise<Built> }
)

const VIDEO = "16 / 9"
const PORTRAIT = "9 / 16"
const FETCH_TIMEOUT = 5000

function getTikTokEmbed(id: string): Built {
  return {
    src: `https://www.tiktok.com/player/v1/${id}?music_info=1&description=1&rel=0`,
    aspectRatio: PORTRAIT,
  }
}

// LLM Disclosure: provider regex & build methods were generated using claude -
// then manually improved & cleaned up
export const providers: Provider[] = [
  {
    name: "youtube",
    re: /^(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/,
    build: ([, id], url) => {
      const t = url.searchParams.get("t")
      const isShorts = url.pathname.startsWith("/shorts/")
      return {
        src: `https://www.youtube-nocookie.com/embed/${id}${t ? `?start=${t}` : ""}`,
        aspectRatio: isShorts ? PORTRAIT : VIDEO,
        ...(isShorts && { height: 400 }),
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
    build: ([, id]) => getTikTokEmbed(id!),
  },
  // NOTE: These never worked
  // Short links (vm.tiktok.com/xxx, vt.tiktok.com/xxx, tiktok.com/t/xxx) are
  // redirects, which can't be followed cross-origin. TikTok's oEmbed accepts
  // them and allows CORS, so use it to get the video id
  // {
  //   name: "tiktok",
  //   re: /^(?:(?:vm|vt)\.tiktok\.com|tiktok\.com\/t)\/\w+/,
  //   resolve: async (_m, url) => {
  //     const res = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url.href)}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT) })
  //     if (!res.ok) return null
  //     const { embed_product_id: id } = (await res.json()) as { embed_product_id?: string }
  //     console.log(id)
  //     return id && /^\d+$/.test(id) ? getTikTokEmbed(id) : null
  //   },
  // },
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
        src: clip
          ? `https://clips.twitch.tv/embed?clip=${clip}&${parent}`
          : `https://player.twitch.tv/?${video ? `video=v${video}` : `channel=${channel}`}&${parent}`,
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
  {
    name: "bluesky",
    re: /^bsky\.app\/profile\/([^/]+)\/post\/(\w+)/,
    resolve: async ([, actor, rkey]) => {
      let did = actor!
      if (!did.startsWith("did:")) {
        const res = await fetch(`https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle?handle=${encodeURIComponent(did)}`, {
          signal: AbortSignal.timeout(FETCH_TIMEOUT),
        })
        if (!res.ok) {
          console.error(`Bluesky handle lookup failed for ${did}: ${res.status}`)
          return null
        }
        did = ((await res.json()) as { did: string }).did
      }
      return { src: `https://embed.bsky.app/embed/${did}/app.bsky.feed.post/${rkey}`, height: 400 }
    },
  },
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

// Async results are cached per URL, so re-rendering a message (or the same
// link posted multiple times) doesn't refetch
const pendingCache = new Map<string, Promise<Embed | null>>()

export function getEmbed(input: string, opts: EmbedOptions = {}): Embed | PendingEmbed | null {
  const url = new URL(input)

  // Do not trust non secure links. UI will also display a warning when clicking those
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null
  }

  const target = url.hostname.replace(/^(?:www|m|mobile)\./, "") + url.pathname + url.search

  for (const provider of providers) {
    const match = target.match(provider.re)

    if (!match) continue

    if ("resolve" in provider) {
      const providerName = provider.name
      return {
        provider: providerName,
        resolve: () => {
          let cached = pendingCache.get(input)

          if (!cached) {
            cached = provider.resolve(match, url, opts).then(
              (result) => (result ? { provider: providerName, ...result } : null),
              (err) => {
                console.error(`Failed to resolve ${providerName} embed`, err)
                return null
              },
            )

            pendingCache.set(input, cached)
          }

          return cached
        },
      }
    }

    // Build can crash with wrong options or some unknown error. Just render a
    // normal link in that case
    let result: Built
    try {
      result = provider.build(match, url, opts)
    } catch (err) {
      console.error(`Failed to build ${provider.name} embed`, err)
      return null
    }

    if (!result) {
      return null
    }

    return { provider: provider.name, ...result }
  }

  return null
}

export function isPendingEmbed(embed: Embed | PendingEmbed): embed is PendingEmbed {
  return "resolve" in embed
}
