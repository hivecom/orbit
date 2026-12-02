<script setup lang="ts">
// TODO: user information card
// import { Popout } from '@dolanske/vui';
// import { ref, useTemplateRef } from 'vue';
// import UserMiniProfile from '../user/UserMiniProfile.vue';

// const props = defineProps<{
//   isMe: boolean
// }>()

// const open = ref(false)
// const anchor = useTemplateRef("anchor")
</script>

<template>
  <!-- @click="open = !open" -->
  <button class="o-chat-mention" ref="anchor">
    <slot></slot>
  </button>

  <!-- <Popout :anchor="anchor" :visible="open" @click-outside="open = false">
    <UserMiniProfile />
  </Popout> -->
</template>
