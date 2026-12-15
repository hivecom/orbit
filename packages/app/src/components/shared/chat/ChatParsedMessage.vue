<script setup lang="ts">
import { computed, defineComponent } from "vue"
import { parseMessage } from "../../../lib/parse/parse-message"
import type { Channel } from "core/types"
import type { ServerWithGroupedChannels } from "../../../stores/irc"
import { ContextMenu, DropdownItem } from "@dolanske/vui"
import { useClipboard } from "@vueuse/core"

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

const emit = defineEmits<{
  reply: []
}>()

const { copy } = useClipboard()
</script>

<template>
  <ContextMenu>
    <component :is="comp" :content="props.content" :server="props.server" :channel="props.channel"></component>
    <template #menu>
      <DropdownItem size="s" @click="emit('reply')">
        <template #icon>
          <i-solar-reply-2-linear />
        </template>
        Reply
      </DropdownItem>
      <DropdownItem size="s" @click="copy(props.content)">
        <template #icon>
          <i-solar-copy-linear />
        </template>
        Copy
      </DropdownItem>
    </template>
  </ContextMenu>
</template>
