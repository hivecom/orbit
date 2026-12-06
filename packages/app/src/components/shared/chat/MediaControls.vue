<script setup lang="ts">
import { computed, ref } from "vue"
import { Button, Slider } from "@dolanske/vui"
import { IconPauseLinear, IconPlayLinear, IconVolumeCrossLinear, IconVolumeLoudLinear } from "@iconify-prerendered/vue-solar"
import { formatMediaTimestamp } from "../../../lib/media"
import { clamp } from "../../../lib/format"
import type { MediaPlayer } from "../../../composables/useMediaPlayer"

const props = defineProps<{
  player: MediaPlayer
  // `video` controls overlay the media and only show on hover, `audio`
  // controls are always visible
  variant: "video" | "audio"
}>()

// The player object is created once by the parent, so destructuring keeps the refs
const { playing, elapsed, duration, elapsedPercent, volume, toggle, seek, toggleMute } = props.player

// Mouse moving over the track
const hoveringTrack = ref(false)
const hoverRatio = ref(0)
const hoveringTimestamp = computed(() => duration.value * hoverRatio.value)

function getTrackRatio(event: MouseEvent) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  if (!rect.width) return 0

  return clamp(0, (event.clientX - rect.left) / rect.width, 1)
}

function handleMouseMove(event: MouseEvent) {
  hoverRatio.value = getTrackRatio(event)
}

function jump(event: MouseEvent) {
  seek(duration.value * getTrackRatio(event))
}
</script>

<template>
  <div class="o-media-controls" :class="props.variant">
    <div class="o-media-track" @mousemove="handleMouseMove" @click="jump" @mouseenter="hoveringTrack = true" @mouseleave="hoveringTrack = false" :class="{ hovering: hoveringTrack }">
      <div class="o-media-track-progress" :style="{ width: elapsedPercent + '%' }" />
      <span class="o-media-track-timestamp" :style="{ left: clamp(5, hoverRatio * 100, 95) + '%' }">{{ formatMediaTimestamp(hoveringTimestamp) }}</span>
    </div>
    <div class="o-media-control-row">
      <Button variant="fill" square plain @click="toggle">
        <IconPlayLinear v-show="!playing" />
        <IconPauseLinear v-show="playing" />
      </Button>
      <Button variant="fill" square plain @click="toggleMute">
        <IconVolumeLoudLinear v-show="volume > 0" />
        <IconVolumeCrossLinear v-show="volume <= 0" />
      </Button>
      <Slider v-model="volume" :min="0" :max="100" />
      <p class="o-media-timestamp"><span>{{ formatMediaTimestamp(elapsed) }}</span> / <span>{{ formatMediaTimestamp(duration) }}</span></p>
    </div>
  </div>
</template>
