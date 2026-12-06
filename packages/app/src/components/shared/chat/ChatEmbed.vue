<script setup lang="ts">
import { onDeactivated, ref } from "vue"
import type { Embed } from "../../../lib/parse/embed-providers"

const props = defineProps<{
  embed: Embed
}>()

const loaded = ref(false)

onDeactivated(() => (loaded.value = false))
// TODO & REVIEW: add "hide this" embed button - can this be implemented right now?
// Wouldn't hiding it show it again on next session? Or should we actually store
// a hash of the message? Solution is too ambigious for now
</script>

<template>
  <div class="o-chat-embed" :class="[props.embed.provider, { loaded }]">
    <iframe @load="loaded = true" :src="props.embed.src" :height="props.embed.height" :style="{ aspectRatio: props.embed.aspectRatio, height: props.embed.height }" loading="lazy" frameborder="0" allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write" />
  </div>
</template>
