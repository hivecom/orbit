<script setup lang="ts">
import { useTemplateRef } from "vue"
import { useMediaPlayer } from "../../../composables/useMediaPlayer"
import MediaControls from "./MediaControls.vue"

const props = defineProps<{
  src: string
}>()

const audio = useTemplateRef<HTMLAudioElement>("audioRef")
const player = useMediaPlayer(audio)
</script>

<template>
  <div class="o-chat-audio">
    <MediaControls :player variant="audio" />
    <audio ref="audioRef" :src="props.src" preload="metadata" />
  </div>
</template>
