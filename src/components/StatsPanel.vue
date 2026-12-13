<script setup>
import { computed, onUnmounted, ref, watch } from "vue";
import { formatTime } from "../lib/math.js";
import { t } from "../lib/i18n.js";

const props = defineProps({
  answered: Number,
  correct: Number,
  totalTime: Number,
  minTime: Number,
  maxTime: Number,
  mode: String,
  timeLeft: Number,
  lang: String,
  visible: { type: Boolean, default: true },
});

const accuracy = computed(() => props.answered > 0 ? (props.correct / props.answered) * 100 : 0);
const avgTime = computed(() => props.answered > 0 ? props.totalTime / props.answered : 0);
const wrong = computed(() => props.answered - props.correct);

function useAnimatedNumber(source, format) {
  const display = ref(0);
  let raf;
  watch([source, () => props.visible !== false], ([target, animate]) => {
    cancelAnimationFrame(raf);
    if (!animate) { display.value = target; return; }
    const start = performance.now();
    const duration = 500;
    const tick = (now) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      display.value = eased * target;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }, { immediate: true });
  onUnmounted(() => cancelAnimationFrame(raf));
  return computed(() => (format ? format(display.value) : Math.round(display.value)));
}

const accText = useAnimatedNumber(accuracy, (v) => Math.round(v) + "%");
const answeredText = useAnimatedNumber(() => props.answered);
const correctText = useAnimatedNumber(() => props.correct);
</script>

<template>
  <div class="section-card" :style="{
    animation: 'cardFadeIn 0.5s cubic-bezier(0.16, 1, 0.3, 1) both',
  }">
    <div class="section-title">{{ t(lang, "sessionSummary") }}</div>

    <!-- Big accuracy circle -->
    <div class="result-acc-ring">
      <svg viewBox="0 0 100 100" class="result-acc-svg">
        <circle cx="50" cy="50" r="42" fill="none" stroke="var(--glass-border)" stroke-width="8" />
        <circle cx="50" cy="50" r="42" fill="none" stroke="var(--accent-solid)" stroke-width="8"
          stroke-dasharray="263.9" :stroke-dashoffset="263.9 * (1 - accuracy / 100)"
          stroke-linecap="round" transform="rotate(-90 50 50)" />
      </svg>
      <div class="result-acc-text">
        <span>{{ accText }}</span>
      </div>
    </div>

    <div class="stat-grid">
      <div class="stat-item">
        <div class="stat-value"><span>{{ answeredText }}</span></div>
        <div class="stat-label">{{ t(lang, "totalQ") }}</div>
      </div>
      <div class="stat-item">
        <div class="stat-value"><span>{{ correctText }}</span></div>
        <div class="stat-label">{{ t(lang, "correctQ") }}</div>
      </div>
      <div class="stat-item">
        <div class="stat-value" style="color: var(--error-color)">{{ wrong }}</div>
        <div class="stat-label">{{ t(lang, "wrongQ") }}</div>
      </div>
      <div class="stat-item">
        <div class="stat-value" style="font-size:1rem">{{ answered > 0 ? formatTime(avgTime) + "s" : "0s" }}</div>
        <div class="stat-label">{{ t(lang, "avgTime") }}</div>
      </div>
      <div class="stat-item">
        <div class="stat-value" style="font-size:1rem">{{ answered > 0 ? formatTime(minTime) + "s" : "0s" }}</div>
        <div class="stat-label">{{ t(lang, "bestTime") }}</div>
      </div>
      <div class="stat-item">
        <div class="stat-value" style="font-size:1rem">{{ answered > 0 ? formatTime(maxTime) + "s" : "0s" }}</div>
        <div class="stat-label">{{ t(lang, "worstTime") }}</div>
      </div>
    </div>

    <div class="timed-result-info" v-if="mode === 'timed'">
      {{ t(lang, "timeLeftLabel") }}: {{ timeLeft?.toFixed?.(0) ?? timeLeft ?? 0 }}s
    </div>
  </div>
</template>
