<script setup lang="ts">
import { useTemplateRef } from "vue"
import { useConfigStore } from "../../../stores/config"
import { Button } from "@dolanske/vui"
import { IconPlayBold } from "@iconify-prerendered/vue-solar"
import { useMediaPlayer } from "../../../composables/useMediaPlayer"
import MediaControls from "./MediaControls.vue"

const config = useConfigStore()

const props = defineProps<{
  src: string
}>()

const video = useTemplateRef<HTMLVideoElement>("videoRef")
const player = useMediaPlayer(video)
const { played, toggle } = player
</script>

<template>
  <div class="o-chat-video">
    <MediaControls v-if="played" :player variant="video" />
    <Button variant="fill" square size="l" class="o-video-play" v-show="!played" @click="toggle">
      <IconPlayBold />
    </Button>
    <video ref="videoRef" :src="props.src" preload="metadata" :style="{ 'max-height': config.options.appearance_chat_media_max_height + 'px' }" @click="toggle" />
  </div>
</template>
