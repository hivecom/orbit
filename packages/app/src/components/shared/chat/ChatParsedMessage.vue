<script setup lang="ts">
import { computed, defineComponent } from "vue"
import { parseMessage } from "../../../lib/parse/parse-message"
import type { Channel } from "core/types"
import type { ServerWithGroupedChannels } from "../../../stores/irc"

interface Props {
  content: string
  channel: Channel
  server: ServerWithGroupedChannels
}

const props = defineProps<Props>()

const comp = defineComponent({
  props: { content: String, channel: {}, server: {} },
  setup({ content, channel, server }: Props) {
    const result = computed(() => parseMessage(content, server, channel))
    return () => result.value
  },
})
</script>

<template>
  <component :is="comp" :content="props.content" :server="props.server" :channel="props.channel"></component>
</template>
