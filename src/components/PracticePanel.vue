<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { t } from "../lib/i18n.js";
import Numpad from "./Numpad.vue";
import { speakQuestion, unlockAudio } from "../lib/feedback.js";

/* 触屏判定：maxTouchPoints 在 CDP 模拟与真机上都可靠，ontouchstart 作为兜底 */
const isTouch = () =>
  typeof window !== "undefined" &&
  (navigator.maxTouchPoints > 0 ||
    "ontouchstart" in window ||
    window.matchMedia?.("(pointer: coarse)")?.matches === true);

const props = defineProps({
  question: { type: Object, default: null },
  index: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  streak: { type: Number, default: 0 },
  streakFireLevel: { type: Number, default: 0 },
  feedbackText: { type: String, default: "" },
  feedbackType: { type: String, default: "" },
  inputDisabled: { type: Boolean, default: false },
  submitDisabled: { type: Boolean, default: false },
  nextDisabled: { type: Boolean, default: false },
  isFinished: { type: Boolean, default: false },
  mode: { type: String, default: "free" },
  timeLeft: { type: Number, default: 0 },
  explanation: { type: String, default: "" },
  lang: { type: String, default: "zh" },
});

const emit = defineEmits(["submit", "next", "end"]);

const answer = defineModel("answer", { type: String, default: "" });

const inputRef = ref(null);
const feedbackRef = ref(null);

const inputClass = computed(() => {
  let cls = "answer-input";
  if (props.feedbackType === "correct") cls += " correct-flash animate-pulse-glow";
  else if (props.feedbackType === "wrong") cls += " wrong-flash animate-shake";
  return cls;
});

const progressPct = computed(() => (props.total > 0 ? (props.index / props.total) * 100 : 0));
const progressNow = computed(() => Math.round(progressPct.value));

/* 已答满设定题数：再点「下一题」不会出新题（状态机在 total 处停住）。
   限时模式的 total 是 9999 占位，不会触发。 */
const reachedLimit = computed(() => props.total > 0 && props.index >= props.total);

/* ── 主按钮三态：提交 → 下一题 → 查看结果（同一个按钮，位置不变） ──
   还没作答（输入框可用）= 提交；答完（输入框 disabled）= 下一题；
   答满设定题数或本轮已结束（限时到点）= 查看结果 —— 用户始终按同一个位置，
   和「回车提交、再回车切题」的手感保持一致。 */
const sessionDone = computed(() => props.isFinished || reachedLimit.value);

const primaryAction = computed(() => {
  if (sessionDone.value) {
    return { label: t(props.lang, "viewResultBtn"), disabled: false, action: "end" };
  }
  if (props.inputDisabled) {
    return { label: t(props.lang, "nextBtn"), disabled: props.nextDisabled, action: "next" };
  }
  return { label: t(props.lang, "submitBtn"), disabled: props.submitDisabled, action: "submit" };
});

/* 动作在按下的那一刻才决定，按钮才能跟着「提交 → 下一题 → 查看结果」原地切换 */
function onPrimaryClick() {
  emit(primaryAction.value.action);
}

// Streak fire animation
const streakClass = computed(() => {
  if (props.streakFireLevel >= 2) return "streak-bar streak-blazing";
  if (props.streakFireLevel >= 1) return "streak-bar streak-hot";
  if (props.streak > 0) return "streak-bar streak-warm";
  return "streak-bar";
});

/* 答题进度：限时模式显示剩余时间，其余统一显示「已答 / 总量」 */
const progressText = computed(() =>
  props.mode === "timed"
    ? `${t(props.lang, "timeLeftLabel")} ${props.timeLeft}s`
    : `${props.index} / ${props.total}`
);

const streakEmoji = computed(() =>
  props.streak >= 10 ? "🔥🔥" : props.streak >= 5 ? "🔥" : "💪"
);

function replay() {
  unlockAudio();
  speakQuestion(props.question, props.lang);
}

function onAnswerInput(e) {
  answer.value = e.target.value;
}

/* 桌面用物理键盘输入；触屏以屏幕键盘为主，不弹系统键盘 */
function focusInput() {
  if (inputRef.value && !props.inputDisabled && !isTouch()) inputRef.value.focus();
}

/* 反馈弹跳：先摘掉动画类、强制回流，再挂回去，好让同一个类反复触发 */
function playFeedbackPop() {
  if (props.feedbackType && feedbackRef.value) {
    feedbackRef.value.classList.remove("animate-feedback-pop");
    void feedbackRef.value.offsetWidth;
    feedbackRef.value.classList.add("animate-feedback-pop");
  }
}

onMounted(() => {
  focusInput();
  playFeedbackPop();
});

watch(() => props.inputDisabled, focusInput, { flush: "post" });
watch(() => props.feedbackType, playFeedbackPop, { flush: "post" });
</script>

<template>
  <section class="section-card practice-card" :aria-label="t(lang, 'practiceTitle')">
    <!-- ── 状态行：进度 + 连击 ── -->
    <div class="practice-status">
      <span class="practice-progress">{{ progressText }}</span>
      <div class="practice-status-right">
        <button
          v-if="question"
          class="icon-btn practice-speak"
          type="button"
          :aria-label="t(lang, 'replayBtn')"
          :title="t(lang, 'replayBtn')"
          @click="replay"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M11 5 6.5 9H3.5v6h3L11 19V5Z" stroke="currentColor" stroke-width="1.8"
              stroke-linejoin="round" />
            <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
              stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </button>
        <div :class="streakClass">
          <span class="streak-icon" aria-hidden="true">{{ streakEmoji }}</span>
          <span class="streak-count">{{ t(lang, "streakFireLabel", streak) }}</span>
        </div>
      </div>
    </div>

    <!-- ── Timed countdown ring ── -->
    <div v-if="mode === 'timed'" class="timed-header">
      <div
        class="countdown-ring"
        role="timer"
        aria-live="off"
        :aria-label="`${t(lang, 'timeLeftLabel')} ${timeLeft}s`"
      >
        <svg viewBox="0 0 40 40" class="countdown-svg" aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="none" stroke="var(--glass-border)" stroke-width="3" />
          <circle cx="20" cy="20" r="17" fill="none"
            :stroke="timeLeft <= 10 ? 'var(--error-color)' : 'var(--accent-solid)'"
            stroke-width="3" stroke-dasharray="106.8"
            :stroke-dashoffset="106.8 * (1 - timeLeft / 60)"
            stroke-linecap="round" transform="rotate(-90 20 20)" />
        </svg>
        <span class="countdown-text" :class="{ 'countdown-danger': timeLeft <= 10 }">{{ timeLeft }}s</span>
      </div>
    </div>

    <!-- ── 算式 —— 视觉中心 ── -->
    <div class="question-display question-slide-in" :key="question?.display || index">
      <span class="question-num">{{ question ? t(lang, "questionPrefix", index + 1) : "" }}</span>
      <span class="question-text" aria-live="polite">{{ question ? `${question.display} = ?` : "" }}</span>
    </div>

    <!-- ── 作答区 ── -->
    <div class="answer-area">
      <input
        ref="inputRef"
        type="text"
        inputmode="none"
        :class="inputClass"
        :placeholder="t(lang, 'answerPlaceholder')"
        autocomplete="off"
        autocorrect="off"
        :spellcheck="false"
        :aria-label="t(lang, 'answerPlaceholder')"
        :value="answer"
        @input="onAnswerInput"
        :disabled="inputDisabled"
        :readonly="isTouch()"
      />
      <button
        class="glass-btn"
        :class="{ 'is-accent': inputDisabled || sessionDone }"
        @click="onPrimaryClick"
        :disabled="primaryAction.disabled"
        aria-live="polite"
      >{{ primaryAction.label }}</button>
    </div>

    <!-- ── 数字键盘（触屏设备） ── -->
    <Numpad v-model="answer" :disabled="inputDisabled" :lang="lang" />

    <!-- ── 反馈 ── -->
    <div
      ref="feedbackRef"
      class="feedback"
      :class="{ correct: feedbackType === 'correct', wrong: feedbackType === 'wrong' }"
      role="status"
      aria-live="polite"
    >{{ feedbackText }}</div>

    <!-- ── 错题解析 ── -->
    <div v-if="explanation" class="error-explanation">{{ explanation }}</div>

    <!-- ── 进度条（限时模式用倒计时环代替） ── -->
    <div v-if="mode !== 'timed'" class="progress-wrap">
      <div class="progress-bar-outer" role="progressbar" aria-valuemin="0" aria-valuemax="100"
        :aria-valuenow="progressNow">
        <div class="progress-bar-inner" :style="{ width: progressPct + '%' }" />
      </div>
      <span class="progress-label">{{ index }} / {{ total }}</span>
    </div>

    <!-- ── 操作按钮：主操作已并入上方作答区的同一个按钮，
        这里只保留「提前结束」；本轮结束（答满/时间到）时它和「查看结果」
        是同一个动作，整行藏掉，避免两个按钮做同一件事。 ── -->
    <div v-if="!sessionDone" class="btn-row">
      <button class="btn-secondary" @click="emit('end')">{{ t(lang, "endBtn") }}</button>
    </div>
  </section>
</template>
