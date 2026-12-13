<script setup>
import { computed, ref } from "vue";
import { t } from "../lib/i18n.js";
import { QUESTION_TYPES, TYPE_GROUPS } from "../lib/math.js";
import { isSoundOn, isSpeechOn, setSoundOn, setSpeechOn } from "../lib/prefs.js";
import { playCorrect, unlockAudio } from "../lib/feedback.js";

const THEMES = [
  { id: "pink", labelKey: "themePink", color: "#DC4C1F" },
  { id: "blue", labelKey: "themeBlue", color: "#3F5BA9" },
  { id: "green", labelKey: "themeGreen", color: "#2E7D5B" },
  { id: "purple", labelKey: "themePurple", color: "#7A4E9E" },
];

const MODES = [
  { id: "free", labelKey: "modeFree", descKey: "modeDescFree" },
  { id: "timed", labelKey: "modeTimed", descKey: "modeDescTimed" },
  { id: "daily", labelKey: "modeDaily", descKey: "modeDescDaily" },
  { id: "error-review", labelKey: "modeError", descKey: "modeDescError" },
];

const props = defineProps({
  lang: { type: String, default: "zh" },
  hideModeGroup: { type: Boolean, default: false },
});

const questionType = defineModel("questionType", { type: String });
const count = defineModel("count", { type: Number });
const currentTheme = defineModel("currentTheme", { type: String });
const selectedMode = defineModel("selectedMode", { type: String });

const soundOn = ref(isSoundOn());
const speechOn = ref(isSpeechOn());

const toggleSound = () => {
  const next = setSoundOn(!soundOn.value);
  soundOn.value = next;
  if (next) { unlockAudio(); playCorrect(); }   // 开启时立刻给个试听
};
const toggleSpeech = () => { speechOn.value = setSpeechOn(!speechOn.value); };

// Group question types
const grouped = computed(() => {
  const groups = {};
  TYPE_GROUPS.forEach((g) => { groups[g.id] = []; });
  QUESTION_TYPES.forEach((type) => {
    if (groups[type.group]) groups[type.group].push(type);
  });
  return TYPE_GROUPS.filter((g) => groups[g.id].length > 0).map((g) => ({
    ...g,
    types: groups[g.id],
  }));
});

function onCountInput(e) {
  const val = parseInt(e.target.value, 10);
  if (!isNaN(val) && val > 0) count.value = val;
}
</script>

<template>
  <div class="section-card">
    <div class="section-title">{{ t(lang, "typeLabel") }}</div>

    <!-- 模式选择：默认隐藏（模式选择器已上提到首页 Hero 下方，
        通过 hideModeGroup 避免同一页出现两个模式选择器） -->
    <div v-if="!hideModeGroup" class="settings-field">
      <span class="settings-field-label">{{ t(lang, "modeLabel") }}</span>
      <div class="mode-group">
        <button
          v-for="m in MODES"
          :key="m.id"
          class="mode-chip"
          :class="{ active: selectedMode === m.id }"
          @click="selectedMode = m.id"
        >
          <span class="mode-chip-title">{{ t(lang, m.labelKey) }}</span>
          <span class="mode-chip-desc">{{ t(lang, m.descKey) }}</span>
        </button>
      </div>
    </div>

    <!-- 题型分组 -->
    <div class="settings-field">
      <div v-for="group in grouped" :key="group.id" class="type-group">
        <div class="type-group-label">{{ t(lang, group.labelKey) }}</div>
        <div class="type-grid">
          <button
            v-for="qt in group.types"
            :key="qt.id"
            class="type-chip"
            :class="{ active: questionType === qt.id }"
            :aria-pressed="questionType === qt.id"
            @click="questionType = qt.id"
          >{{ t(lang, qt.labelKey) }}</button>
        </div>
      </div>
    </div>

    <!-- 题目数量（仅自由练习） -->
    <div v-if="selectedMode === 'free'" class="settings-inline">
      <label class="settings-field-label" for="dmm-count">{{ t(lang, "countLabel") }}</label>
      <input
        id="dmm-count"
        type="number"
        :value="count"
        @input="onCountInput"
        min="1" max="10000" step="1"
      />
      <span class="settings-hint">{{ t(lang, "countHint") }}</span>
    </div>

    <div class="settings-divider" />

    <!-- 声音与播报 -->
    <div class="section-title" :style="{ marginBottom: '12px' }">{{ t(lang, "feedbackTitle") }}</div>
    <div class="type-grid">
      <button
        class="type-chip"
        :class="{ active: soundOn }"
        :aria-pressed="soundOn"
        @click="toggleSound"
      >{{ soundOn ? `🔊 ${t(lang, "soundOn")}` : `🔇 ${t(lang, "soundOff")}` }}</button>
      <button
        class="type-chip"
        :class="{ active: speechOn }"
        :aria-pressed="speechOn"
        @click="toggleSpeech"
      >{{ speechOn ? `🗣️ ${t(lang, "speechOn")}` : `🤐 ${t(lang, "speechOff")}` }}</button>
    </div>

    <div class="settings-divider" />

    <!-- 主题配色 -->
    <div class="section-title" :style="{ marginBottom: '12px' }">{{ t(lang, "themeTitle") }}</div>
    <div class="theme-picker">
      <button
        v-for="tItem in THEMES"
        :key="tItem.id"
        class="theme-swatch"
        :class="{ active: currentTheme === tItem.id }"
        :style="{ '--swatch-color': tItem.color }"
        @click="currentTheme = tItem.id"
        :aria-label="t(lang, tItem.labelKey)"
        :aria-pressed="currentTheme === tItem.id"
      >
        <span class="theme-swatch-circle" />
        <span class="theme-swatch-label">{{ t(lang, tItem.labelKey) }}</span>
      </button>
    </div>
  </div>
</template>
