import { computed, ref, toValue, watch, type MaybeRefOrGetter } from "vue"
import { useEventListener } from "@vueuse/core"
import { calculateVolumeLog } from "../lib/media"

/**
 * Shared playback state for `<video>` and `<audio>` elements. Pass the result
 * into `MediaControls.vue` to render the track & control row.
 */
export function useMediaPlayer(target: MaybeRefOrGetter<HTMLMediaElement | null | undefined>) {
  // Play state
  const played = ref(false)
  const playing = ref(false)
  const elapsed = ref(0)
  const duration = ref(0)

  const elapsedPercent = computed(() => {
    return duration.value ? (elapsed.value / duration.value) * 100 : 0
  })

  function toggle() {
    const el = toValue(target)
    if (!el) return

    if (el.paused || el.ended) {
      played.value = true
      el.play().catch(() => {})
    } else {
      el.pause()
    }
  }

  function seek(time: number) {
    const el = toValue(target)
    if (!el || !duration.value) return

    el.currentTime = time
    elapsed.value = time
  }

  useEventListener(target, "play", () => (playing.value = true))
  useEventListener(target, "pause", () => (playing.value = false))
  useEventListener(target, "timeupdate", () => {
    const el = toValue(target)
    if (el) {
      elapsed.value = el.currentTime
    }
  })
  useEventListener(target, ["loadedmetadata", "durationchange"], () => {
    const d = toValue(target)?.duration ?? 0
    duration.value = Number.isFinite(d) ? d : 0
  })

  // Volume (0-100, applied logarithmically)
  const volume = ref(100)
  const prevVolume = ref(0)

  watch(
    [volume, () => toValue(target)],
    ([value, el]) => {
      if (el) {
        el.volume = calculateVolumeLog(value)
      }
    },
    { immediate: true },
  )

  function toggleMute() {
    if (volume.value === 0) {
      volume.value = prevVolume.value || 100
    } else {
      prevVolume.value = volume.value
      volume.value = 0
    }
  }

  return {
    played,
    playing,
    elapsed,
    duration,
    elapsedPercent,
    volume,
    toggle,
    seek,
    toggleMute,
  }
}

export type MediaPlayer = ReturnType<typeof useMediaPlayer>
