<script setup lang="ts">
import { onDeactivated, ref, shallowRef, watch } from "vue"
import { isPendingEmbed, type Embed, type PendingEmbed } from "../../../lib/parse/embed-providers"
import ChatExternalLink from "./ChatExternalLink.vue"

const props = defineProps<{
  url: string
  embed: Embed | PendingEmbed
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
</script>

<template>
  <div v-if="resolved" class="o-chat-embed" :class="[resolved.provider, { loaded }]">
    <iframe
      @load="loaded = true"
      :src="resolved.src"
      :height="resolved.height"
      :style="{ aspectRatio: resolved.aspectRatio, height: resolved.height }"
      loading="lazy"
      frameborder="0"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share"
      allowfullscreen
    />
  </div>
  <ChatExternalLink v-else :href="props.url" />
</template>
