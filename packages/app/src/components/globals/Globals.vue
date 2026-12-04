<script setup lang="ts">
import { Toasts } from "@dolanske/vui"
import GlobalChatExternalLink from "./GlobalChatExternalLink.vue"
import GlobalChatImageGallery from "./GlobalChatImageGallery.vue"
import GlobalChatChannelJoin from "./GlobalChatChannelJoin.vue"

// Houses all components registered globally an always accessible
</script>

<template>
  <Toasts placement="top-end" />
  <GlobalChatExternalLink />
  <GlobalChatImageGallery />
  <GlobalChatChannelJoin />
</template>
