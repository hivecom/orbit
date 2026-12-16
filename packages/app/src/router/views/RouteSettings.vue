<script setup lang="ts">
import { Button, Divider, Flex, Input, Kbd, Select, setColorTheme, Slider, Switch } from "@dolanske/vui"
import { useConfigStore } from "../../stores/config"
import { computed } from "vue"
import { useRouter } from "vue-router"
import { capitalize } from "../../lib/format"

// TODO: header + back button float & search

// TODO: refactor value indicator for chat. Unify the media max height, chat
// width, center chat and add "vertical density" and mode (irc, modern, third
// option? pord?) and have the indicator display all of these settings

const config = useConfigStore()
const router = useRouter()

const CHAT_MIN_WIDTH = 40
const CHAT_MAX_WIDTH = 100

const CHAT_MEDIA_MAX_HEIGHT = 1024
const CHAT_MEDIA_MIN_HEIGHT = 32

const safeguardedWidth = computed({
  get: () => config.options.appearance_chat_width,
  set: (value) => (config.options.appearance_chat_width = Math.min(CHAT_MAX_WIDTH, Math.max(value, CHAT_MIN_WIDTH))),
})

const safeguardedImageHeight = computed({
  get: () => config.options.appearance_chat_media_max_height,
  set: (value) => (config.options.appearance_chat_media_max_height = Math.min(CHAT_MEDIA_MAX_HEIGHT, Math.max(value, CHAT_MEDIA_MIN_HEIGHT))),
})

const themeOptions = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
]

const activeTheme = computed({
  get: () => [{ value: config.options.appearance_global_theme, label: capitalize(config.options.appearance_global_theme) }],
  set: (options) => {
    if (!options) return
    config.options.appearance_global_theme = options[0].value
    setColorTheme(options[0].value as any)
  },
})

const safeguardedKeywords = computed({
  get: () => config.options.appearance_chat_keywords.join(", "),
  set: (value) =>
    (config.options.appearance_chat_keywords = value
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean)),
})
</script>

<template>
  <div class="container-m settings-page">
    <div class="settings-title">
      <h2>Settings</h2>
      <Button square plain class="settings-close-button" @click="router.back()">
        <i-solar-arrow-left-linear />
      </Button>
    </div>
    <Divider class="mt-s mb-xl" />
    <section class="settings-section">
      <h3>Appearance</h3>
      <h4>Global</h4>
      <Flex column :gap="0">
        <label for="theme-select" class="vui-label">Theme variant</label>
        <Select single :options="themeOptions" v-model="activeTheme" name="theme-select" />
      </Flex>
      <!-- <Switch disabled reversed accent label="Zen mode" hint="Greatly simplifies the UI, removing distractions." v-model="config.options.appearance_global_zen_enabled" /> -->
      <h4>Chat</h4>
      <Switch
        reversed
        accent
        label="Colored usernames"
        hint="Generate a random username color using the username as a seed"
        v-model="config.options.appearance_chat_colored_usernames"
      />
      <Switch reversed accent label="Show status messages" hint="User joined / quit and so on" v-model="config.options.appearance_chat_show_status_messages" />
      <Switch reversed accent label="Show timestamps" hint="Display timestampts in chat view" v-model="config.options.appearance_chat_timestamps_enabled" />
      <Input
        label="Timestamp format"
        v-model="config.options.appearance_chat_timestamps_format"
        :disabled="!config.options.appearance_chat_timestamps_enabled"
      />
      <Switch reversed accent label="Smooth scroll" hint="Scrolling mode for when chat auto-scrolls" v-model="config.options.appearance_chat_smooth_scroll" />
      <Switch
        reversed
        accent
        label="Show embeds"
        hint="Display embedded content from various links like Spotify, YouTube etc."
        v-model="config.options.appearance_chat_embed_enabled"
      />
      <Divider />
      <Flex column :gap="0">
        <label for="chat-width-input" class="vui-label">Media max height</label>
        <p class="vui-hint">Clamp the maximum height of media elements in the chat</p>
        <Flex y-center gap="l">
          <Slider :value-text="(v: number) => `${v}px`" v-model="safeguardedImageHeight" :min="CHAT_MEDIA_MIN_HEIGHT" :max="CHAT_MEDIA_MAX_HEIGHT" />
          <span>{{ safeguardedImageHeight }}px</span>
        </Flex>
      </Flex>
      <Flex column :gap="0">
        <label for="chat-width-input" class="vui-label">Chat width</label>
        <p class="vui-hint">Percentual width of the chat compared to its window. On small devices, the width might be automatically adjusted</p>
        <Flex y-center gap="l">
          <Slider :value-text="(v: number) => `${v}%`" v-model="safeguardedWidth" :min="CHAT_MIN_WIDTH" :max="CHAT_MAX_WIDTH" />
          <span>{{ safeguardedWidth }}%</span>
        </Flex>
      </Flex>
      <Switch
        reversed
        accent
        label="Center chat"
        hint="If width is other than 100%, the chat will be in the center of the chat window"
        v-model="config.options.appearance_chat_center_chat"
      />
      <div class="settings-chat-indicator">
        <div class="width-indicator">
          <div
            class="width-indicator chat"
            :class="{ center: config.options.appearance_chat_center_chat }"
            :style="{ width: config.options.appearance_chat_width + '%' }"
          >
            <span>{{ config.options.appearance_chat_width + "%" }}</span>
          </div>
        </div>
      </div>
      <Input
        label="Keywords"
        placeholder="Dog, Dawg, Chips..."
        expand
        hint="Comma separated list of words that'll be highlighted when they appear in chat"
        v-model.lazy="safeguardedKeywords"
      />
    </section>
    <section class="settings-section">
      <h3>Shortcuts</h3>
      <Flex v-for="value in config.keymap" expand x-between y-center>
        <div>
          <span class="vui-label">{{ value.title }}</span>
          <p class="vui-hint">{{ value.description }}</p>
        </div>
        <Flex gap="xxs">
          <Kbd v-for="key in value.keys.split('+')" :key :keys="key" />
        </Flex>
      </Flex>
    </section>
  </div>
</template>

<style scoped>
.settings-page {
  padding-block: var(--space-s);
  padding-inline: 64px;
  margin: unset;

  :deep(.vui-switch) {
    .vui-hint {
      display: block;
      max-width: 480px;
    }
  }

  :deep(.vui-slider) {
    width: 224px;
  }
}

.settings-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-xl);
  margin-bottom: 96px;
  padding-bottom: 96px;
  border-bottom: 1px solid var(--color-border-weak);
}

.settings-chat-indicator {
  display: flex;
  align-items: center;
  background-color: var(--color-bg-medium);
  border-radius: var(--border-radius-l);
  height: 40px;
  padding-inline: var(--space-l);
  corner-shape: squircle;
  /* margin-bottom: var(--space-l); */

  .width-indicator {
    width: 100%;
    position: relative;
    border-bottom: 1px solid var(--color-border-strong);
    z-index: 1;
    min-width: 150px;

    span {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      padding: 2px var(--space-m);
      background-color: var(--color-bg-medium);
      white-space: nowrap;
      font-size: var(--font-size-xs);
      font-variant-numeric: tabular-nums;
    }

    &.chat {
      border-color: var(--color-accent);
      z-index: 2;
      transform: translateY(1px);

      &.center {
        margin-inline: auto;
      }

      &:before,
      &:after {
        background-color: var(--color-accent);
      }
    }

    &:before,
    &:after {
      content: "";
      position: absolute;
      left: 0;
      top: -8px;
      bottom: -8px;
      width: 1px;
      background-color: var(--color-border-strong);
    }

    &:after {
      left: 100%;
    }
  }
}

.settings-title {
  position: relative;
  padding-bottom: 3px;

  .settings-close-button {
    position: absolute;
    left: -48px;
    top: 50%;
    transform: translateY(-50%);
  }
}

h3 {
  font-size: var(--font-size-xl);

  & + h4 {
    margin-top: 0;
  }
}

h4 {
  font-size: var(--font-size-l);
  margin-top: var(--space-xxl);
  margin-bottom: calc(var(--space-m) * -1);
}

h3,
h4 {
  font-weight: var(--font-weight-medium);
}
</style>
