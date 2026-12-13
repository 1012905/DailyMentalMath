<script setup>
import { formatAnswer, formatTime } from "../lib/math.js";
import { t } from "../lib/i18n.js";

defineProps({
  visible: Boolean,
  history: { type: Array, default: () => [] },
  lang: String,
});
</script>

<template>
  <div class="section-card" :style="{
    display: visible ? 'block' : 'none',
    animation: visible ? 'cardFadeIn 0.5s cubic-bezier(0.16, 1, 0.3, 1) both' : 'none',
  }">
    <div class="section-title">{{ t(lang, "historyTitle") }}</div>
    <div class="history-list">
      <div
        v-for="(h, i) in history"
        :key="i"
        class="history-item"
        :style="{ 'animation-delay': i * 0.05 + 's' }"
      >
        <span class="icon">{{ h.correct ? "✅" : "❌" }}</span>
        <span class="detail">
          {{ h.question }} = <b>{{ formatAnswer(h.correctAns) }}</b>{{ h.correct ? "" : t(lang, "wrongAnswerNote", h.userAns) }}
        </span>
        <span class="time">{{ formatTime(h.elapsed) }}s</span>
      </div>
      <div
        v-if="history.length === 0"
        class="history-item"
        :style="{ opacity: 0.5, textAlign: 'center' }"
      >{{ t(lang, "historyEmpty") }}</div>
    </div>
  </div>
</template>
