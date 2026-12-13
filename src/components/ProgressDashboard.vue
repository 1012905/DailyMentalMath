<script setup>
import { computed } from "vue";
import { loadStatsHistory } from "../hooks/usePractice.js";
import { t } from "../lib/i18n.js";

const props = defineProps({ lang: String });

/* props 是响应式的：读取用 props.lang，不要解构出快照 */

const stats = computed(() => loadStatsHistory());

const totalSessions = computed(() => stats.value.length);

const totalQuestions = computed(() => stats.value.reduce((sum, s) => sum + (s.total || 0), 0));

const overallAccuracy = computed(() => {
  const s = stats.value;
  if (s.length === 0) return 0;
  const correct = s.reduce((sum, stat) => sum + (stat.correct || 0), 0);
  const total = s.reduce((sum, stat) => sum + (stat.total || 0), 0);
  return total > 0 ? correct / total : 0;
});

const avgTime = computed(() => {
  const s = stats.value;
  if (s.length === 0) return 0;
  const sum = s.reduce((acc, stat) => acc + (stat.avgTime || 0) * (stat.total || 0), 0);
  const total = s.reduce((acc, stat) => acc + (stat.total || 0), 0);
  return total > 0 ? sum / total : 0;
});

const bestStreak = computed(() => {
  return Math.max(...stats.value.map((s) => s.maxStreak || 0), 0);
});

const recentAccuracy = computed(() => {
  const recent = stats.value.slice(-5);
  if (recent.length === 0) return null;
  const c = recent.reduce((sum, s) => sum + (s.correct || 0), 0);
  const t2 = recent.reduce((sum, s) => sum + (s.total || 0), 0);
  return t2 > 0 ? c / t2 : 0;
});

// ── Accuracy trend (last 10 sessions) ──
const accuracyTrend = computed(() => {
  return stats.value.slice(-10).map((s) => s.accuracy || 0);
});

const maxTrend = computed(() => Math.max(...accuracyTrend.value, 0.01));

/* 模式名（不带 emoji 的短名，用于分布 chip） */
const MODE_NAME_KEYS = {
  free: "modeNameFree",
  timed: "modeNameTimed",
  daily: "modeNameDaily",
  "error-review": "modeNameError",
};
const modeName = (mode) => t(props.lang, MODE_NAME_KEYS[mode] || "modeNameFree");

// ── Calculate stats by operator (infer from session data) ──
// Since we don't have per-operator breakdown, estimate from mode
const modeBreakdown = computed(() => {
  const breakdown = {};
  stats.value.forEach((s) => {
    const mode = s.mode || "free";
    breakdown[mode] = (breakdown[mode] || 0) + (s.total || 0);
  });
  return Object.entries(breakdown)
    .map(([mode, count]) => ({ mode, count }))
    .sort((a, b) => b.count - a.count);
});
</script>

<template>
  <div class="progress-dashboard">
    <!-- Summary Stats -->
    <div class="progress-summary">
      <div class="progress-stat">
        <div class="progress-stat-value">{{ totalSessions }}</div>
        <div class="progress-stat-label">{{ t(lang, "leaderboardTotalSessions") }}</div>
      </div>
      <div class="progress-stat">
        <div class="progress-stat-value">{{ totalQuestions }}</div>
        <div class="progress-stat-label">{{ t(lang, "totalQ") }}</div>
      </div>
      <div class="progress-stat">
        <div class="progress-stat-value">{{ (overallAccuracy * 100).toFixed(0) }}%</div>
        <div class="progress-stat-label">{{ t(lang, "accuracy") }}</div>
      </div>
      <div class="progress-stat">
        <div class="progress-stat-value">{{ avgTime.toFixed(1) }}s</div>
        <div class="progress-stat-label">{{ t(lang, "avgTime") }}</div>
      </div>
      <div class="progress-stat">
        <div class="progress-stat-value">{{ bestStreak }}</div>
        <div class="progress-stat-label">{{ t(lang, "streakLabel") }}</div>
      </div>
      <div class="progress-stat" v-if="recentAccuracy !== null">
        <div class="progress-stat-value">{{ (recentAccuracy * 100).toFixed(0) }}%</div>
        <div class="progress-stat-label">{{ t(lang, "recentAccuracy") }}</div>
      </div>
    </div>

    <!-- Accuracy Trend Chart -->
    <div class="section-card" v-if="accuracyTrend.length >= 2" style="padding:var(--space-12);margin-bottom:0;">
      <div class="section-title" style="margin-bottom:var(--space-8);font-size:var(--text-small);">
        {{ t(lang, "accuracyTrend") }}
      </div>
      <div class="chart-bars" style="height:60px;">
        <div
          class="chart-bar-wrapper"
          v-for="(val, i) in accuracyTrend"
          :key="i"
          :title="(val * 100).toFixed(0) + '%'"
        >
          <div class="chart-bar" :style="{
            height: (val / maxTrend) * 100 + '%',
            background: val >= 0.8 ? 'var(--color-success)' : val >= 0.5 ? '#f59e0b' : 'var(--color-error)',
          }" />
        </div>
      </div>
    </div>

    <!-- Mode Breakdown -->
    <div class="section-card" v-if="modeBreakdown.length > 0" style="padding:var(--space-12);margin-bottom:0;">
      <div class="section-title" style="margin-bottom:var(--space-8);font-size:var(--text-small);">
        {{ t(lang, "modeBreakdown") }}
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">
        <span class="weak-op-chip high" v-for="m in modeBreakdown" :key="m.mode">
          {{ modeName(m.mode) }} · {{ m.count }}{{ t(lang, "unitQuestions") }}
        </span>
      </div>
    </div>
  </div>
</template>
