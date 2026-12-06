<script setup lang="ts">
const props = defineProps<{
  src: string
}>()
</script>

<template>
  <audio class="o-chat-audio" :src="props.src" controls preload="metadata" />
</template>
