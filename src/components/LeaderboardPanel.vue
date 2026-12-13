<script setup>
import { computed } from "vue";
import { loadStatsHistory } from "../hooks/usePractice.js";
import { t } from "../lib/i18n.js";

defineProps({ lang: String });

const stats = computed(() => loadStatsHistory());
const isEmpty = computed(() => stats.value.length === 0);

const bestSession = computed(() => {
  const s = stats.value;
  if (s.length === 0) return null;
  return s.reduce((best, cur) => (cur.accuracy > best.accuracy ? cur : best), s[0]);
});

const totalAnswered = computed(() => stats.value.reduce((sum, s) => sum + (s.total || 0), 0));
const totalCorrect = computed(() => stats.value.reduce((sum, s) => sum + (s.correct || 0), 0));
const overallAcc = computed(() => totalAnswered.value > 0 ? (totalCorrect.value / totalAnswered.value * 100).toFixed(0) : 0);
</script>

<template>
  <div class="section-card" v-if="isEmpty">
    <div class="section-title">{{ t(lang, "leaderboardTitle") }}</div>
    <div class="lb-empty">{{ t(lang, "leaderboardEmpty") }}</div>
  </div>
  <div class="section-card" v-else>
    <div class="section-title">{{ t(lang, "leaderboardTitle") }}</div>
    <div class="leaderboard">
      <div class="lb-row">
        <span class="lb-rank top1">📊</span>
        <span class="lb-user">{{ t(lang, "leaderboardOverallAcc") }}</span>
        <span class="lb-score">{{ overallAcc }}%</span>
        <span class="lb-accuracy">{{ totalCorrect }}/{{ totalAnswered }} {{ t(lang, "leaderboardQuestionUnit") }}</span>
      </div>
      <div class="lb-row">
        <span class="lb-rank top2">🏅</span>
        <span class="lb-user">{{ t(lang, "leaderboardBestAcc") }}</span>
        <span class="lb-score">{{ bestSession ? (bestSession.accuracy * 100).toFixed(0) : 0 }}%</span>
        <span class="lb-accuracy">{{ bestSession ? bestSession.correct : 0 }}/{{ bestSession ? bestSession.total : 0 }}</span>
      </div>
      <div class="lb-row">
        <span class="lb-rank top3">📝</span>
        <span class="lb-user">{{ t(lang, "leaderboardTotalSessions") }}</span>
        <span class="lb-score">{{ stats.length }}</span>
        <span class="lb-accuracy">{{ t(lang, "leaderboardCountUnit") }}</span>
      </div>
    </div>
  </div>
</template>
