<script setup lang="ts">
import { onBeforeMount, onDeactivated, ref, shallowRef, watch } from "vue"
import { isPendingEmbed, type Embed, type PendingEmbed } from "../../../lib/parse/embed-providers"
import ChatExternalLink from "./ChatExternalLink.vue"
import { ContextMenu, DropdownItem } from "@dolanske/vui"

const props = defineProps<{
  url: string
  embed: Embed | PendingEmbed
  msgid: string
}>()

const loaded = ref(false)
const resolved = shallowRef<Embed | null>(null)

// Resolve embed when it loads and ignore if props change after loading
watch(
  () => props.embed,
  (embed) => {
    if (!isPendingEmbed(embed)) {
      resolved.value = embed
      return
    }

    resolved.value = null
    embed.resolve().then((result) => {
      if (props.embed === embed) {
        resolved.value = result
      }
    })
  },
  { immediate: true },
)

onDeactivated(() => (loaded.value = false))

// Handles hashing & displaying of embedded content
// const hashed = ref("")
const show = ref(true)

onBeforeMount(() => {
  // hashed.value = hash(props.url).toString()

  if (isHidden()) {
    show.value = false
  }
})

function isHidden() {
  return !!localStorage.getItem(props.msgid)
}

// Hashes the content and stores if it's hidden or not
function toggleEmbed() {
  if (isHidden()) {
    localStorage.removeItem(props.msgid)
    show.value = true
  } else {
    show.value = false
    localStorage.setItem(props.msgid, "true")
  }
}
</script>

<template>
  <ContextMenu>
    <div v-if="resolved && show" class="o-chat-embed" :class="[resolved.provider, { loaded }]">
      <iframe
        @load="loaded = true"
        :src="resolved.src"
        :height="resolved.height"
        :style="{ aspectRatio: resolved.aspectRatio, height: resolved.height }"
        loading="lazy"
        frameborder="0"
        allow="fullscreen; picture-in-picture; web-share"
        allowfullscreen
      />
    </div>
    <ChatExternalLink v-else :href="props.url" />
    <template #menu>
      <DropdownItem size="s" @click="toggleEmbed">{{ show ? "Hide embed" : "Show embed" }}</DropdownItem>
    </template>
  </ContextMenu>
</template>
