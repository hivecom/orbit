<script setup lang="ts">
import type { Embed } from "../../../lib/parse/embed-providers"

const props = defineProps<{
  embed: Embed
}>()

// TODO: add "hide this" embed button
</script>

<template>
  <div class="o-chat-embed" :class="[props.embed.provider]">
    <iframe :src="props.embed.src" :height="props.embed.height" :style="{ aspectRatio: props.embed.aspectRatio, height: props.embed.height }" loading="lazy" frameborder="0" allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write" />
  </div>
</template>
