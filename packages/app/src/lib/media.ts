export function isPlaying(element: HTMLMediaElement | null) {
  if (!element) return false
  return !!(element.currentTime > 0 && !element.paused && !element.ended && element.readyState > 2)
}

// Logaritmic loudness setting
const MIN_DB = -10

export function calculateVolumeLog(value: number) {
  if (value <= 0) return 0
  const db = MIN_DB * (1 - value / 100)
  return Math.min(1, 10 ** (db / 20))
}

// Converts `media.currentTime` into a readable `m:s` format
export function formatMediaTimestamp(duration: number) {
  const min = Math.floor(duration / 60)
  const sec = Math.floor(duration % 60)
    .toString()
    .padStart(2, "0")
  return `${min}:${sec}`
}
