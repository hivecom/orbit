<script setup lang="ts">
import type { ChannelInfo } from "core/wasm"
import { useIRCJoinChannel } from "../../../composables/useIRCJoinChannel"
import { Confirm, Flex } from "@dolanske/vui"
import { ref } from "vue"
import { IconUsersGroupTwoRoundedBold } from "@iconify-prerendered/vue-solar"

// TODO: refactor to use the global modal instead of per-component one

const props = defineProps<{
  serverId: number
  channel: ChannelInfo
  joined: boolean
}>()

const { join } = useIRCJoinChannel()

function doJoin() {
  join(props.serverId, props.channel.name)
}

function handleClick() {
  if (props.joined) {
    doJoin()
  } else {
    showJoinModal.value = true
  }
}

const showJoinModal = ref(false)
</script>

<template>
  <button class="o-chat-mention is-channel" @click="handleClick">
    <slot></slot>
  </button>

  <Confirm :open="showJoinModal" @cancel="showJoinModal = false" @confirm="doJoin" :confirm-text="`Join ${props.channel.name}`" confirm-variant="accent" :title="`Join ${props.channel.name}?`" :card="{ footerSeparator: true }" centered>
    <p>{{ props.channel.topic }}</p>
    <Flex y-center gap="xs" class="mt-m">
      <IconUsersGroupTwoRoundedBold />
      <span>{{ props.channel.user_count }}</span>
    </Flex>
  </Confirm>
</template>
