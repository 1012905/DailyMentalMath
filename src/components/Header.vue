<script setup>
import { t } from "../lib/i18n.js";

defineProps({
  isDark: Boolean,
  lang: String,
  page: String,
});

defineEmits(["toggle-theme", "toggle-lang", "back"]);
</script>

<template>
  <header class="app-header">
    <button
      v-if="page && page !== 'settings'"
      class="icon-btn header-back"
      @click="$emit('back')"
      :aria-label="t(lang, 'settingsTitle')"
      :title="t(lang, 'settingsTitle')"
    >
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
        <path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>

    <div class="header-left">
      <h1>{{ t(lang, "appTitle") }}</h1>
      <span class="header-sub">{{ t(lang, "appSubtitle") }}</span>
    </div>

    <div class="header-actions">
      <button
        class="lang-switch-btn"
        @click="$emit('toggle-lang')"
        :aria-label="t(lang, 'langAria')"
      >
        {{ t(lang, "langSwitch") }}
      </button>

      <button
        class="icon-btn"
        @click="$emit('toggle-theme')"
        :aria-label="isDark ? t(lang, 'ariaToggleThemeLight') : t(lang, 'ariaToggleTheme')"
        :aria-pressed="isDark"
        :title="isDark ? t(lang, 'ariaThemeLight') : t(lang, 'ariaThemeDark')"
      >
        <svg
          v-if="isDark"
          width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"
        >
          <path d="M20.5 14.6A8.6 8.6 0 1 1 9.4 3.5a7 7 0 0 0 11.1 11.1Z"
            stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
        </svg>
        <svg
          v-else
          width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4.2" stroke="currentColor" stroke-width="1.8" />
          <path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6"
            stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </button>
    </div>
  </header>
</template>
