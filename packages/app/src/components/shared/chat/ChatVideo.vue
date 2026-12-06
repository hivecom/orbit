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
  if (!video.value) return

  if (playing.value) {
    video.value.pause()
    playing.value = false
  } else {
    played.value = true
    video.value.play()
    playing.value = true
  }
}

useEventListener(video, "timeupdate", () => {
  if (video.value) {
    elapsed.value = video.value.currentTime
  }
})

useEventListener(video, "ended", () => {
  if (video.value) {
    playing.value = false
  }
})

useEventListener(video, "loadedmetadata", () => {
  if (video.value) {
    duration.value = video.value.duration
  }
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
    volume.value = prevVolume.value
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
const hoveringTimestamp = ref(0)
const hoveringPos = ref(0)

const canvasLeft = ref(0)
const canvasWidth = ref(0)

watch(
  video,
  (target) => {
    if (!target) return
    const { width, left } = target.getBoundingClientRect()
    canvasLeft.value = left
    canvasWidth.value = width
  },
  { flush: "post", immediate: true },
)

function getMouseAudioTimestamp() {
  return duration.value * (((100 / canvasWidth.value) * hoveringPos.value) / 100)
}

function handleMouseMove(event: MouseEvent) {
  hoveringPos.value = event.clientX - canvasLeft.value
  hoveringTimestamp.value = getMouseAudioTimestamp()
}

function jump() {
  if (video.value) {
    video.value.currentTime = getMouseAudioTimestamp()
  }
}
</script>

<template>
  <div class="o-chat-video">
    <div class="o-media-controls" v-if="video?.played">
      <div class="o-media-track" @mousemove="handleMouseMove" @click="jump" @mouseenter="hoveringTrack = true" @mouseleave="hoveringTrack = false" :class="{ hovering: hoveringTrack }">
        <div class="o-media-track-progress" :style="{ width: elapsedPercent + '%' }" />
        <span class="o-media-track-timestamp" :style="{ left: elapsedPercent + '%' }">{{ formatMediaTimestamp(hoveringTimestamp) }}</span>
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
