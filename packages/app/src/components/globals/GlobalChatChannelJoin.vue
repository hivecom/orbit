<script setup lang="ts">
import type { ChannelInfo } from "core/wasm"
import { Confirm, Grid } from "@dolanske/vui"
import { computed } from "vue"
import { IconChatLineLinear, IconUsersGroupTwoRoundedBold } from "@iconify-prerendered/vue-solar"
import { closeMsgModal, isMsgActive, messageModalState } from "../../lib/parse/parse-message"
import { useIRCJoinChannel } from "../../composables/useIRCJoinChannel"

const { join } = useIRCJoinChannel()

const data = computed(() => {
  if (!isMsgActive("channel")) return null
  return messageModalState.value!.data as { serverId: number; channel: ChannelInfo }
})

function doJoin() {
  if (!data.value) return
  const { serverId, channel } = data.value
  closeMsgModal()
  join(serverId, channel.name)
}
</script>

<template>
  <Confirm :open="isMsgActive('channel')" @cancel="closeMsgModal()" @confirm="doJoin" :confirm-text="`Join ${data?.channel.name}`" confirm-variant="accent" :title="`Join ${data?.channel.name}?`" :card="{ footerSeparator: true }" centered>
    <Grid gap="l" class="mt-m" columns="16px 1fr" y-start>
      <IconChatLineLinear class="text-color-lighter" />
      <p class="m-0">{{ data?.channel.topic }}</p>

      <IconUsersGroupTwoRoundedBold class="text-color-lighter" />
      <span>{{ data?.channel.user_count }}</span>
    </Grid>
  </Confirm>
</template>
