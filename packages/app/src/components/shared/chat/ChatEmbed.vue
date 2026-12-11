<script setup lang="ts">
import { onDeactivated, ref, shallowRef, watch } from "vue"
import { isPendingEmbed, type Embed, type PendingEmbed } from "../../../lib/parse/embed-providers"
import ChatExternalLink from "./ChatExternalLink.vue"
import { ContextMenu, DropdownItem, pushToast } from "@dolanske/vui"
import { useClipboard } from "@vueuse/core"
import { IconCopyLinear } from "@iconify-prerendered/vue-solar"

const props = defineProps<{
  url: string
  embed: Embed | PendingEmbed
}>()

const loaded = ref(false)
const resolved = shallowRef<Embed | null>(null)

const show = ref(true)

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

const { copy } = useClipboard()
function copyLink() {
  pushToast("Link copied to clipboard")
  copy(props.url)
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
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share"
        allowfullscreen
      />
    </div>
    <ChatExternalLink v-else :href="props.url" />
    <template #menu>
      <DropdownItem size="s" @click="copyLink">
        <template #icon>
          <IconCopyLinear />
        </template>
        Copy link
      </DropdownItem>
      <DropdownItem size="s" @click="show = !show">{{ show ? "Hide embed" : "Show embed" }}</DropdownItem>
    </template>
  </ContextMenu>
</template>
