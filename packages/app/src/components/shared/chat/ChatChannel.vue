<script setup lang="ts">
import type { ChannelInfo } from "core/wasm"
import { useIRCJoinChannel } from "../../../composables/useIRCJoinChannel"
import { openMsgModal } from "../../../lib/parse/parse-message"

const props = defineProps<{
  serverId: number
  channel: ChannelInfo
  joined: boolean
}>()

const { join } = useIRCJoinChannel()

function handleClick() {
  if (props.joined) {
    join(props.serverId, props.channel.name)
  } else {
    openMsgModal("channel", { serverId: props.serverId, channel: props.channel })
  }
}
</script>

<template>
  <button class="o-chat-mention is-channel" @click="handleClick">
    <slot></slot>
  </button>
</template>
