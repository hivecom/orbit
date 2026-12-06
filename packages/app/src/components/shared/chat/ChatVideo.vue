<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from "vue"
import { useConfigStore } from "../../../stores/config"
import { Button, Slider } from "@dolanske/vui"
import { IconPauseLinear, IconPlayBold, IconPlayLinear, IconVolumeCrossLinear, IconVolumeLoudLinear } from "@iconify-prerendered/vue-solar"
import { calculateVolumeLog, formatMediaTimestamp } from "../../../lib/media"
import { useEventListener } from "@vueuse/core"

// TODO: extract controls and track to shared components so audio can reuse them

const config = useConfigStore()

const props = defineProps<{
  src: string
}>()

const video = useTemplateRef<HTMLVideoElement>("videoRef")

// Play state
const played = ref(false)
const playing = ref(false)
const elapsed = ref(0)
const duration = ref(0)

function toggle() {
  const el = video.value
  if (!el) return

  if (el.paused || el.ended) {
    played.value = true
    el.play().catch(() => {})
  } else {
    el.pause()
  }
}

useEventListener(video, "play", () => (playing.value = true))
useEventListener(video, "pause", () => (playing.value = false))
useEventListener(video, "timeupdate", () => {
  if (video.value) {
    elapsed.value = video.value.currentTime
  }
})

useEventListener(video, ["loadedmetadata", "durationchange"], () => {
  const d = video.value?.duration ?? 0
  duration.value = Number.isFinite(d) ? d : 0
})

// Volume
const volume = ref(100)

watch(
  [volume, video],
  ([value, el]) => {
    if (el) {
      el.volume = calculateVolumeLog(value)
    }
  },
  { immediate: true },
)

const prevVolume = ref(0)

function toggleMute() {
  if (volume.value === 0) {
    volume.value = prevVolume.value || 100
  } else {
    prevVolume.value = volume.value
    volume.value = 0
  }
}

// Mouse moving over the track
const elapsedPercent = computed(() => {
  return duration.value ? (elapsed.value / duration.value) * 100 : 0
})

const hoveringTrack = ref(false)
const hoverRatio = ref(0)
const hoveringTimestamp = computed(() => duration.value * hoverRatio.value)

function getTrackRatio(event: MouseEvent) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  if (!rect.width) return 0

  return Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
}

function handleMouseMove(event: MouseEvent) {
  hoverRatio.value = getTrackRatio(event)
}

function jump(event: MouseEvent) {
  if (!video.value || !duration.value) return

  const time = duration.value * getTrackRatio(event)
  video.value.currentTime = time
  elapsed.value = time
}
</script>

<template>
  <div class="o-chat-video">
    <div class="o-media-controls" v-if="played">
      <div class="o-media-track" @mousemove="handleMouseMove" @click="jump" @mouseenter="hoveringTrack = true" @mouseleave="hoveringTrack = false" :class="{ hovering: hoveringTrack }">
        <div class="o-media-track-progress" :style="{ width: elapsedPercent + '%' }" />
        <span class="o-media-track-timestamp" :style="{ left: hoverRatio * 100 + '%' }">{{ formatMediaTimestamp(hoveringTimestamp) }}</span>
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

    <Button variant="fill" square size="l" class="o-video-play" v-show="!played" @click="toggle">
      <IconPlayBold />
    </Button>
    <video ref="videoRef" :src="props.src" preload="metadata" :style="{ 'max-height': config.options.appearance_chat_media_max_height + 'px' }" @click="toggle" />
  </div>
</template>
