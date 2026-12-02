<script setup lang="ts">
import { computed, defineComponent } from "vue"
import { parseMessage } from "../../../lib/parse-message"
import type { Channel } from "core/types"

interface Props {
  content: string
  channel: Channel
}

const props = defineProps<Props>()

const comp = defineComponent({
  props: { content: String, channel: {} },
  setup({ content, channel }: Props) {
    const result = computed(() => parseMessage(content, channel))
    return () => result.value
  },
})
</script>

<template>
  <component :is="comp" :content="props.content" :channel="props.channel"></component>
</template>
