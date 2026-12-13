<script setup>
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, watch } from "vue";
import Header from "./components/Header.vue";
import SkeletonPage from "./components/Skeleton.vue";
import ProgressDashboard from "./components/ProgressDashboard.vue";
import LeaderboardPanel from "./components/LeaderboardPanel.vue";
import ChartBar from "./components/ChartBar.vue";
import ConfettiOverlay from "./components/ConfettiOverlay.vue";
import usePractice, {
  loadErrorBank,
  loadStatsHistory,
  loadAchievements,
  loadStreakDays,
  clearStatsHistory,
} from "./hooks/usePractice.js";
import { t } from "./lib/i18n.js";
import { useTheme } from "./hooks/useTheme.js";
import { useLocale } from "./hooks/useLocale.js";

const SettingsPanel = defineAsyncComponent({
  loader: () => import("./components/SettingsPanel.vue"),
  loadingComponent: SkeletonPage,
  delay: 0,
});
const PracticePanel = defineAsyncComponent({
  loader: () => import("./components/PracticePanel.vue"),
  loadingComponent: SkeletonPage,
  delay: 0,
});
const StatsPanel = defineAsyncComponent({
  loader: () => import("./components/StatsPanel.vue"),
  loadingComponent: SkeletonPage,
  delay: 0,
});
const HistoryPanel = defineAsyncComponent({
  loader: () => import("./components/HistoryPanel.vue"),
  loadingComponent: SkeletonPage,
  delay: 0,
});

const ACHIEVEMENT_DEFS = [
  { id: "streak-7", emoji: "🔥", labelKey: "achvStreak7", descKey: "achvStreak7Desc" },
  { id: "speed-star", emoji: "⚡", labelKey: "achvSpeedStar", descKey: "achvSpeedStarDesc" },
  { id: "night-owl", emoji: "🌙", labelKey: "achvNightOwl", descKey: "achvNightOwlDesc" },
  { id: "perfectionist", emoji: "👑", labelKey: "achvPerfectionist", descKey: "achvPerfectionistDesc" },
  { id: "steady", emoji: "🪨", labelKey: "achvSteady", descKey: "achvSteadyDesc" },
  { id: "collector", emoji: "🏅", labelKey: "achvCollector", descKey: "achvCollectorDesc" },
  { id: "lightning", emoji: "⚡", labelKey: "achvLightning", descKey: "achvLightningDesc" },
  { id: "perfect-daily", emoji: "✨", labelKey: "achvPerfectDaily", descKey: "achvPerfectDailyDesc" },
];

const MODES = [
  { id: "free", emoji: "🏃", labelKey: "modeFree", descKey: "modeDescFree" },
  { id: "timed", emoji: "⏱️", labelKey: "modeTimed", descKey: "modeDescTimed" },
  { id: "daily", emoji: "📅", labelKey: "modeDaily", descKey: "modeDescDaily" },
  { id: "error-review", emoji: "🔁", labelKey: "modeError", descKey: "modeDescError" },
];

const ACHV_COLLAPSE_KEY = "dmm-achv-collapsed";

const { currentTheme, isDark, toggleTheme } = useTheme();
const { lang, toggleLang } = useLocale();

const page = ref("settings"); // settings | practice | results
const questionType = ref("two-digit-addsub");
const questionCount = ref(10);
const selectedMode = ref("free");
const newAchvToast = ref("");
const achvOpen = ref(
  (() => { try { return localStorage.getItem(ACHV_COLLAPSE_KEY) !== "1"; } catch { return true; } })()
);

// 只有顶层 ref 才会在模板里自动解包，所以这里必须解构，不能留 practice.xxx
const {
  question,
  index,
  total,
  streak,
  streakFireLevel,
  feedbackText,
  feedbackType,
  inputDisabled,
  submitDisabled,
  nextDisabled,
  answerValue,
  isFinished,
  mode,
  timeLeft,
  explanation,
  history,
  answered,
  correct,
  totalTime,
  minTime,
  maxTime,
  showConfetti,
  startPractice,
  submitAnswer,
  nextQuestion,
  endSession,
} = usePractice();

// 支持 manifest 快捷方式 / 分享链接带参进入：?mode=daily 直接开始练习。
// 只消费白名单内的值，非法值忽略；读完即从地址栏移除，避免刷新后重复触发。
onMounted(() => {
  try {
    const wanted = new URLSearchParams(window.location.search).get("mode");
    const valid = ["free", "timed", "daily", "error-review"];
    if (wanted && valid.includes(wanted)) {
      selectedMode.value = wanted;
      const type = localStorage.getItem("dmm-type") || "two-digit-addsub";
      if (wanted !== "error-review" || loadErrorBank().length > 0) {
        startPractice(wanted, { questionType: type, count: questionCount.value });
        page.value = "practice";
      }
    }
    if (wanted) {
      const url = new URL(window.location.href);
      url.searchParams.delete("mode");
      window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    }
  } catch { /* 参数解析失败不影响正常启动 */ }
});

const toggleAchv = () => {
  const next = !achvOpen.value;
  achvOpen.value = next;
  try { localStorage.setItem(ACHV_COLLAPSE_KEY, next ? "0" : "1"); } catch {}
};

// 结算后比对成就快照，只提示本轮新解锁的第一条
watch(isFinished, (finished) => {
  if (!finished) return;
  const unlocked = loadAchievements();
  const prevUnlocked = JSON.parse(sessionStorage.getItem("dmm-prev-achv") || "[]");
  const newly = unlocked.filter((a) => !prevUnlocked.find((p) => p.id === a.id));
  if (newly.length > 0) {
    const achv = ACHIEVEMENT_DEFS.find((a) => a.id === newly[0].id);
    if (achv) {
      newAchvToast.value = `${achv.emoji} ${t(lang.value, achv.labelKey)}`;
      setTimeout(() => { newAchvToast.value = ""; }, 3000);
    }
  }
  sessionStorage.setItem("dmm-prev-achv", JSON.stringify(unlocked));
});

const handleStart = () => {
  const type = questionType.value;
  localStorage.setItem("dmm-type", type);
  const m = selectedMode.value;
  // 错题本为空时进入「错题重练」会得到空状态，留在首页并提示
  if (m === "error-review" && errorBankCount() === 0) return;
  const opts = { questionType: type, count: questionCount.value };
  startPractice(m, opts);
  page.value = "practice";
};

const handleStartMode = (m) => {
  selectedMode.value = m;
  // 错题本为空时进入「错题重练」会得到空状态，留在首页并提示
  if (m === "error-review" && errorBankCount() === 0) return;
  const type = questionType.value;
  localStorage.setItem("dmm-type", type);
  startPractice(m, { questionType: type, count: questionCount.value });
  page.value = "practice";
};

const handleEnd = () => {
  endSession();
  page.value = "results";
};

const handleRetry = () => {
  handleStart();
};

const handleRetryErrors = () => {
  const type = questionType.value;
  const opts = { questionType: type };
  startPractice("error-review", opts);
  page.value = "practice";
};

/* ── 回车流：第一下回车提交，答完题（输入框 disabled、焦点落回 body）后再按回车 = 下一题 ──
   原来监听挂在 .glass-panel 上，输入框一 disabled 焦点就不在它内部，事件再也冒不上来，
   于是「答完再回车」毫无反应。改到 document 级后焦点在哪都能收到。 */
const reachedLimit = () => total.value > 0 && index.value >= total.value;

const handleNext = () => {
  // 与面板按钮保持一致：答满设定题数后，这个动作是「查看结果」而不是出新题
  if (reachedLimit()) handleEnd();
  else nextQuestion();
};

const onEnter = (e) => {
  if (e.key !== "Enter" || e.repeat || e.isComposing || e.defaultPrevented) return;
  if (page.value !== "practice") return;
  // 焦点在按钮/链接上时交给浏览器原生激活，避免一次按键触发两遍
  const tag = e.target && e.target.tagName;
  if (tag === "BUTTON" || tag === "A") return;
  e.preventDefault();
  if (!inputDisabled.value) submitAnswer();
  else if (!nextDisabled.value) handleNext();
};

onMounted(() => document.addEventListener("keydown", onEnter));
onUnmounted(() => document.removeEventListener("keydown", onEnter));

/* ── 重置历史记录：两步确认（不用 confirm() —— Tauri 的部分 WebView 不弹系统对话框） ── */
const resetArmed = ref(false);
let resetArmTimer = null;

const handleResetHistory = () => {
  if (!resetArmed.value) {
    resetArmed.value = true;
    if (resetArmTimer) clearTimeout(resetArmTimer);
    resetArmTimer = setTimeout(() => { resetArmed.value = false; }, 5000);
    return;
  }
  if (resetArmTimer) { clearTimeout(resetArmTimer); resetArmTimer = null; }
  resetArmed.value = false;
  clearStatsHistory();
};

onUnmounted(() => { if (resetArmTimer) clearTimeout(resetArmTimer); });

/* ── 首页统计（只读 localStorage，不改变逻辑） ── */
const statsHistory = computed(() => loadStatsHistory());
const totalSessions = computed(() => statsHistory.value.length);
const totalQuestions = computed(() => statsHistory.value.reduce((s, x) => s + (x.total || 0), 0));
const overallAcc = computed(() => {
  const list = statsHistory.value;
  const sum = list.reduce((s, x) => s + (x.total || 0), 0);
  const right = list.reduce((s, x) => s + (x.correct || 0), 0);
  return sum > 0 ? Math.round((right / sum) * 100) : 0;
});
const streakDays = () => loadStreakDays().length;
const dailyDone = () => loadStreakDays().includes(new Date().toISOString().slice(0, 10));
const errorBankCount = () => loadErrorBank().length;
const unlockedCount = () => loadAchievements().length;

const chartAccuracyData = computed(() => loadStatsHistory().slice(-10).map((s) => s.accuracy * 100));
const chartTimeData = computed(() => loadStatsHistory().slice(-10).map((s) => s.avgTime));
const chartLabel = computed(() => t(lang.value, "chartLastN", Math.min(loadStatsHistory().length, 10)));

/* 日期走 i18n：英文界面不能出现「月 / 日」 */
const dateLabel = computed(() => {
  const d = new Date();
  try {
    if (lang.value === "en") {
      return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(d);
    }
    return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
  } catch {
    return d.toLocaleDateString();
  }
});

/* 成就进度：读三个 localStorage 统计源，历史版本号变化时整体重算 */
const achievementCards = computed(() => {
  const unlockedList = loadAchievements();
  const achvStats = loadStatsHistory();
  return ACHIEVEMENT_DEFS.map((achv) => {
    const unlocked = unlockedList.find((a) => a.id === achv.id);
    let progress = 0, maxProgress = 1;
    if (achv.id === "streak-7") {
      const days = loadStreakDays();
      progress = Math.min(days.length || 0, 7);
      maxProgress = 7;
    } else if (achv.id === "speed-star") {
      const timedSessions = achvStats.filter(s => s.mode === "timed");
      const best = Math.max(...timedSessions.map(s => s.correct || 0), 0);
      progress = Math.min(best, 30);
      maxProgress = 30;
    } else if (achv.id === "perfectionist") {
      const perfectSessions = achvStats.filter(s => s.accuracy === 1 && s.total >= 10).length;
      progress = Math.min(perfectSessions, 1);
      maxProgress = 1;
    } else if (achv.id === "steady") {
      const bestStreak = Math.max(...achvStats.map(s => s.maxStreak || 0), 0);
      progress = Math.min(bestStreak, 20);
      maxProgress = 20;
    } else if (achv.id === "night-owl") {
      const nightSessions = achvStats.filter(s => {
        const h = new Date(s.date).getHours();
        return h >= 23 || h < 5;
      }).length;
      progress = Math.min(nightSessions, 1);
      maxProgress = 1;
    } else if (achv.id === "lightning") {
      const timedSessions = achvStats.filter(s => s.mode === "timed");
      const best = timedSessions.filter(s => s.avgTime < 3).length;
      progress = Math.min(best, 1);
      maxProgress = 1;
    } else if (achv.id === "perfect-daily") {
      const dailySessions = achvStats.filter(s => s.mode === "daily" && s.accuracy === 1);
      progress = Math.min(dailySessions.length, 1);
      maxProgress = 1;
    } else if (achv.id === "collector") {
      const allOtherIds = ["streak-7","speed-star","night-owl","perfectionist","steady","lightning","perfect-daily"];
      const allUnlocked = allOtherIds.every(id => unlockedList.find(a => a.id === id));
      progress = allUnlocked ? 1 : 0;
      maxProgress = 1;
    }
    const pct = Math.min((progress / maxProgress) * 100, 100);
    return { ...achv, unlocked, progress, maxProgress, pct };
  });
});
</script>

<template>
  <div class="glass-panel">
    <Header
      :is-dark="isDark"
      :lang="lang"
      :page="page"
      @toggle-theme="toggleTheme"
      @toggle-lang="toggleLang"
      @back="page = 'settings'"
    />

    <!-- ── Achievement Toast ── -->
    <div v-if="newAchvToast" class="achv-toast" role="status" aria-live="polite">
      <span class="achv-toast-text">{{ newAchvToast }}</span>
    </div>

    <!-- ══════════════ 设置 / 首页 ══════════════ -->
    <template v-if="page === 'settings'">
      <!-- ── Hero ── -->
      <section class="hero" :aria-label="t(lang, 'appTitle')">
        <span class="hero-eyebrow">
          📅 {{ dateLabel }} · {{ t(lang, "appSubtitle") }}
        </span>
        <h1 class="hero-title">{{ t(lang, "heroTitlePre") }}<em>{{ t(lang, "heroTitleEm") }}</em>{{ t(lang, "heroTitlePost") }}</h1>
        <p class="hero-sub">{{ t(lang, "heroSub") }}</p>

        <!-- 今日挑战 —— 一键直达 -->
        <button v-if="!dailyDone()" class="btn-primary" @click="handleStartMode('daily')">
          {{ t(lang, "heroDailyBtn") }}
        </button>
        <button v-else class="btn-primary" @click="handleStartMode('daily')">
          {{ t(lang, "dailyDoneBtn") }}
        </button>
        <div class="hero-stats">
          <div class="hero-stat">
            <span class="hero-stat-value">{{ streakDays() }}</span>
            <span class="hero-stat-label">{{ t(lang, "heroStatStreak") }}</span>
          </div>
          <div class="hero-stat">
            <span class="hero-stat-value">{{ overallAcc }}<small>%</small></span>
            <span class="hero-stat-label">{{ t(lang, "heroStatAcc") }}</span>
          </div>
          <div class="hero-stat">
            <span class="hero-stat-value">{{ totalQuestions }}</span>
            <span class="hero-stat-label">{{ t(lang, "heroStatQuestions") }}</span>
          </div>
        </div>
      </section>

      <!-- ── 模式选择 ── -->
      <section class="section-card">
        <div class="section-title">{{ t(lang, "modeLabel") }}</div>
        <div class="mode-group" role="radiogroup" :aria-label="t(lang, 'modeLabel')">
          <button
            v-for="m in MODES"
            :key="m.id"
            class="mode-chip"
            :class="{ active: selectedMode === m.id }"
            role="radio"
            :aria-checked="selectedMode === m.id"
            @click="selectedMode = m.id"
          >
            <span class="mode-chip-title">{{ t(lang, m.labelKey) }}</span>
            <span class="mode-chip-desc">{{ t(lang, m.descKey) }}</span>
          </button>
        </div>
        <p
          v-if="selectedMode === 'error-review' && errorBankCount() === 0"
          class="hero-sub"
          :style="{ 'margin-top': '12px' }"
        >
          {{ t(lang, "noErrorsHint") }}
        </p>
      </section>

      <!-- ── 题型 / 数量 / 主题 ── -->
      <SettingsPanel
        v-model:question-type="questionType"
        v-model:count="questionCount"
        v-model:current-theme="currentTheme"
        v-model:selected-mode="selectedMode"
        :lang="lang"
        hide-mode-group
      />

      <div class="cta-sticky">
        <button class="btn-primary" @click="handleStart">
          {{ t(lang, "startBtn") }}
        </button>
      </div>

      <!-- ── 学习进度 ── -->
      <div v-if="totalSessions > 0" class="section-card">
        <div class="section-title">
          <span>{{ t(lang, "statsTitle") }}</span>
          <button
            type="button"
            class="title-action"
            :class="{ 'is-armed': resetArmed }"
            @click="handleResetHistory"
          >
            {{ t(lang, resetArmed ? "resetHistoryConfirmBtn" : "resetHistoryBtn") }}
          </button>
        </div>
        <ProgressDashboard :lang="lang" />
      </div>
    </template>

    <!-- ── Achievement Panel ── -->
    <div v-if="page === 'settings'" class="section-card achv-panel">
      <button
        class="section-title achv-toggle"
        @click="toggleAchv"
        :aria-expanded="achvOpen"
      >
        <span>{{ t(lang, "achvTitle") }} · {{ unlockedCount() }}/{{ ACHIEVEMENT_DEFS.length }}</span>
        <span class="achv-toggle-caret" aria-hidden="true">{{ achvOpen ? "▾" : "▸" }}</span>
      </button>
      <div v-if="achvOpen" class="achv-grid">
        <div
          v-for="card in achievementCards"
          :key="card.id"
          class="achv-card"
          :class="{ unlocked: !!card.unlocked }"
        >
          <span class="achv-emoji">{{ card.unlocked ? card.emoji : "🔒" }}</span>
          <span class="achv-name">{{ t(lang, card.labelKey) }}</span>
          <span class="achv-desc">{{ t(lang, card.descKey) }}</span>
          <template v-if="!card.unlocked && card.maxProgress > 1">
            <div class="achv-progress-bar">
              <div class="achv-progress-fill" :style="{ width: `${card.pct}%` }" />
            </div>
            <span class="achv-progress-text">{{ card.progress }}/{{ card.maxProgress }}</span>
          </template>
        </div>
      </div>
    </div>

    <!-- ══════════════ 练习 ══════════════ -->
    <PracticePanel
      v-if="page === 'practice'"
      v-model:answer="answerValue"
      :question="question"
      :index="index"
      :total="total"
      :streak="streak"
      :streak-fire-level="streakFireLevel"
      :feedback-text="feedbackText"
      :feedback-type="feedbackType"
      :input-disabled="inputDisabled"
      :submit-disabled="submitDisabled"
      :next-disabled="nextDisabled"
      :is-finished="isFinished"
      :mode="mode"
      :time-left="timeLeft"
      :explanation="explanation"
      :lang="lang"
      @submit="submitAnswer"
      @next="handleNext"
      @end="handleEnd"
    />

    <!-- ══════════════ 结果 ══════════════ -->
    <template v-if="page === 'results'">
      <StatsPanel
        :answered="answered"
        :correct="correct"
        :total-time="totalTime"
        :min-time="minTime"
        :max-time="maxTime"
        :mode="mode"
        :time-left="timeLeft"
        :lang="lang"
      />

      <!-- Charts -->
      <div class="section-card">
        <div class="section-title">{{ t(lang, "chartAccuracy") }}</div>
        <ChartBar
          :data="chartAccuracyData"
          :label="chartLabel"
          unit="%"
          color="var(--accent-solid)"
        />
      </div>

      <div class="section-card">
        <div class="section-title">{{ t(lang, "chartTime") }}</div>
        <ChartBar
          :data="chartTimeData"
          :label="chartLabel"
          :unit="t(lang, 'timeUnit')"
          color="var(--accent-solid)"
        />
      </div>

      <HistoryPanel
        :visible="true"
        :history="history"
        :lang="lang"
      />

      <!-- 本地统计面板 -->
      <LeaderboardPanel :lang="lang" />

      <div class="btn-row" style="margin-top: 14px;">
        <button class="btn-primary" @click="handleRetry">{{ t(lang, "retryBtn") }}</button>
        <button v-if="errorBankCount() > 0" class="btn-secondary" @click="handleRetryErrors">
          {{ t(lang, "retryErrorsBtn") }}
        </button>
        <button class="btn-secondary" @click="page = 'settings'">
          {{ t(lang, "settingsTitle") }}
        </button>
      </div>
    </template>

    <!-- ── Confetti Overlay ── -->
    <ConfettiOverlay v-if="showConfetti" />

    <!-- ── Floating Unlock Badge ── -->
    <div v-if="newAchvToast" class="floating-badge">
      {{ newAchvToast }}
    </div>
  </div>
</template>
