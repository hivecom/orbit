<script setup lang="ts">
import { computed, defineComponent, type PropType } from "vue"
import { parseMessage } from "../../../lib/parse/parse-message"
import type { Channel, Message } from "core/types"
import type { ServerWithGroupedChannels } from "../../../stores/irc"
import { ContextMenu, DropdownItem } from "@dolanske/vui"
import { useClipboard } from "@vueuse/core"

interface Props {
  message: Message
  channel: Channel
  server: ServerWithGroupedChannels
}

const props = defineProps<Props>()

const comp = defineComponent({
  props: { message: Object as PropType<Message>, channel: Object as PropType<Channel>, server: Object as PropType<ServerWithGroupedChannels> },
  setup({ message, channel, server }: Props) {
    const result = computed(() => parseMessage(message, server, channel))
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
    <component :is="comp" :message="props.message" :server="props.server" :channel="props.channel"></component>
    <template #menu>
      <DropdownItem size="s" @click="emit('reply')">
        <template #icon>
          <i-solar-reply-2-linear />
        </template>
        Reply
      </DropdownItem>
      <DropdownItem size="s" @click="copy(props.message.text?.content ?? '')">
        <template #icon>
          <i-solar-copy-linear />
        </template>
        Copy
      </DropdownItem>
    </template>
  </ContextMenu>
</template>
