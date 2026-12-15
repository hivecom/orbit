<script setup lang="ts">
import { Button } from "@dolanske/vui"
import type { Reply } from "../../../types/ui"
import { getUserColorStyle } from "../../../lib/color"

interface Props {
  reply: Reply
}

const props = defineProps<Props>()

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <div class="o-reply">
    <div class="o-reply-inner">
      <i-solar-reply-2-linear class="text-color-lighter" />
      <div class="o-reply-user">
        Replying to
        <span class="user" :style="getUserColorStyle(props.reply.user)">{{ props.reply.user }}</span>
      </div>
      <p>{{ props.reply.text }}</p>
      <Button square plain @click="emit('close')">
        <i-ph-x />
      </Button>
    </div>
  </div>
</template>

<style>
.o-reply {
  padding-inline: var(--space-xs);
  padding-bottom: 0;
  margin-bottom: var(--space-xxs);

  & + .o-composer {
    border-top-left-radius: 0;
    border-top-right-radius: 0;
  }

  .o-reply-inner {
    display: flex;
    align-items: center;
    gap: var(--space-s);
    border-top-left-radius: var(--border-radius-m);
    border-top-right-radius: var(--border-radius-m);
    background-color: var(--color-bg-medium);
    padding: var(--space-xxs);
    padding-left: var(--space-m);

    & > svg {
      transform: scale(-1, -1);
    }

    p {
      display: block;
      width: 100%;
      flex: 1;
      font-size: var(--font-size-s);
      white-space: nowrap;
      text-overflow: ellipsis;
      overflow: hidden;
      line-height: var(--line-height-tight);
    }

    .o-reply-user {
      font-size: var(--font-size-s);
      color: var(--color-text-light);

      .user {
        color: var(--user-color);
        font-size: var(--font-size-s);
      }
    }
  }
}
</style>
