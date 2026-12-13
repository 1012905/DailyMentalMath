import { ref, onScopeDispose } from "vue";
import { randInt, formatAnswer, generateQuestion } from "../lib/math.js";
import { t } from "../lib/i18n.js";
import { playCorrect, playWrong, playFinish, speakQuestion, stopSpeaking } from "../lib/feedback.js";

/* ── seeded PRNG (mulberry32) for daily challenges ── */
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getDailySeed() {
  const now = new Date();
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
}

/* ── deterministic question for daily challenge ── */
function getLang() {
  const saved = localStorage.getItem("math-lang");
  return saved || "zh";
}

/* ── localStorage helpers ── */
const ERRORS_KEY = "dmm-error-bank";
const STATS_KEY = "dmm-stats-history";
const ACHV_KEY = "dmm-achievements";
const STREAK_KEY = "dmm-streak-days";

function loadJSON(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
function saveJSON(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

/* ── 练习历史（dmm-stats-history）的响应式版本号 ──
   localStorage 不是响应式的，视图里直接读它拿不到更新。
   任何写入/清空历史的地方 bump 一下，所有在读 loadStatsHistory() 时建立依赖的
   统计（首页 Hero、学习进度、趋势图、排行榜）就会跟着重算。 */
const statsRev = ref(0);

function bumpStatsRev() {
  statsRev.value = statsRev.value + 1;
}

export function loadErrorBank() {
  return loadJSON(ERRORS_KEY, []);
}

export function loadStatsHistory() {
  statsRev.value; // 订阅：历史被清空/追加时让读它的统计视图重算
  return loadJSON(STATS_KEY, []);
}

/** 清空练习历史记录（首页统计 / 趋势图 / 排行榜共用同一份数据） */
export function clearStatsHistory() {
  try { localStorage.removeItem(STATS_KEY); } catch {}
  bumpStatsRev();
}

export function loadAchievements() {
  return loadJSON(ACHV_KEY, []);
}

export function loadStreakDays() {
  return loadJSON(STREAK_KEY, []);
}

function getExplanation(q, lang) {
  const { a, b, op, answer, hint, display } = q;
  const L = lang || getLang();
  const ans = formatAnswer(answer);
  // Special types
  if (op === "补") return t(L, "explainMake100", a, ans);
  if (op === "+...") return display ? `${display} = ${ans}` : `${a} + ... = ${ans}`;
  if (op === "±") return display ? `${display} = ${ans}` : `${a} ± ... = ${ans}`;
  if (op === "≈") return t(L, "explainEstimate", display || `${a} × ${b}`, ans, hint ? t(L, "explainEstimateHint", hint) : "");
  // Standard operators
  switch (op) {
    case "+": return t(L, "explainAdd", a, b, ans);
    case "-": return t(L, "explainSub", a, b, ans);
    case "×": return t(L, "explainMul", a, b, ans);
    case "÷": return t(L, "explainDiv", a, b, ans);
    default: return `${a} ${op} ${b} = ${ans}`;
  }
}

export default function usePractice() {
  const mode = ref("idle"); // idle | free | timed | daily | error-review
  const question = ref(null);
  const index = ref(0);
  const total = ref(0);
  const streak = ref(0);
  const maxStreak = ref(0);
  const answered = ref(0);
  const correct = ref(0);
  const totalTime = ref(0);
  const minTime = ref(Infinity);
  const maxTime = ref(-Infinity);
  const feedbackText = ref("");
  const feedbackType = ref(null);
  const inputDisabled = ref(false);
  const submitDisabled = ref(false);
  const nextDisabled = ref(true);
  const answerValue = ref("");
  const isFinished = ref(false);
  const timeLeft = ref(60);
  const history = ref([]);
  const wrongQuestions = ref([]);
  const explanation = ref("");
  const streakFireLevel = ref(0);
  const showConfetti = ref(false);

  let questionStart = 0;
  let timerId = null;

  // ── helpers ──
  function clearTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  // ── generate next question ──
  function generateNext(typeArg, rng) {
    const type = typeArg || "two-digit-addsub";
    if (rng) {
      // Daily mode: wrap Math.random with seeded PRNG for deterministic questions
      const _rand = Math.random;
      Math.random = rng;
      const q = generateQuestion(type);
      Math.random = _rand;
      return q;
    }
    return generateQuestion(type);
  }

  // ── start practice ──
  function startPractice(newMode, opts = {}) {
    clearTimer();
    const type = opts.questionType || localStorage.getItem("dmm-type") || "two-digit-addsub";

    mode.value = newMode;
    index.value = 0;
    streak.value = 0;
    maxStreak.value = 0;
    answered.value = 0;
    correct.value = 0;
    totalTime.value = 0;
    minTime.value = Infinity;
    maxTime.value = -Infinity;
    feedbackText.value = "";
    feedbackType.value = null;
    inputDisabled.value = false;
    submitDisabled.value = false;
    nextDisabled.value = true;
    answerValue.value = "";
    isFinished.value = false;
    history.value = [];
    wrongQuestions.value = [];
    explanation.value = "";
    streakFireLevel.value = 0;
    showConfetti.value = false;

    if (newMode === "timed") {
      timeLeft.value = 60;
      const count = opts.count || 0;
      total.value = count > 0 ? count : 9999;
      // start countdown
      timerId = setInterval(() => {
        if (timeLeft.value <= 1) {
          timeLeft.value = 0;
          clearTimer();
          endSession();
          return;
        }
        timeLeft.value = timeLeft.value - 1;
      }, 1000);
    } else if (newMode === "daily") {
      total.value = 20;
    } else if (newMode === "error-review") {
      const bank = loadErrorBank();
      const lastSession = bank.length > 0 ? bank[bank.length - 1] : null;
      const errors = lastSession ? [...lastSession.errors] : [];
      wrongQuestions.value = errors;
      total.value = errors.length;
      if (errors.length === 0) {
        // i18n：原先这里是硬编码英文，中文界面下会漏出英文
        feedbackText.value = t(getLang(), "noErrors");
        isFinished.value = true;
        return;
      }
    } else {
      // free mode
      total.value = opts.count || 10;
    }

    showNextQuestion(type);
  }

  // ── show next question ──
  function showNextQuestion(type) {
    const q = mode.value === "error-review"
      ? pickErrorQuestion()
      : mode.value === "daily"
        ? generateNext(type, mulberry32(getDailySeed() + index.value))
        : generateNext(type, null);

    if (!q) { endSession(); return; }
    question.value = q;
    questionStart = performance.now();
    answerValue.value = "";
    inputDisabled.value = false;
    submitDisabled.value = false;
    nextDisabled.value = true;
    feedbackText.value = "";
    feedbackType.value = null;
    explanation.value = "";
    // 语音播报（默认关闭，由 prefs 决定）
    speakQuestion(q, getLang());
  }

  // ── pick from error review queue ──
  function pickErrorQuestion() {
    const remaining = wrongQuestions.value;
    if (remaining.length === 0) return null;
    const idx = Math.floor(Math.random() * remaining.length);
    const err = remaining[idx];
    const display = err.display || `${err.a} ${err.op} ${err.b}`;
    return { a: err.a, b: err.b, op: err.op, answer: err.correctAnswer, display };
  }

  // ── submit answer ──
  function submitAnswer() {
    const q = question.value;
    if (!q) return;
    const raw = answerValue.value.trim();
    if (raw === "") return;
    if (inputDisabled.value) return;

    const elapsed = (performance.now() - questionStart) / 1000;
    const userAns = parseFloat(raw);
    const isCorrect = !isNaN(userAns) && Math.abs(userAns - q.answer) < 0.001;

    answered.value = answered.value + 1;
    if (isCorrect) {
      correct.value = correct.value + 1;
      const newStreak = streak.value + 1;
      maxStreak.value = Math.max(maxStreak.value, newStreak);
      // fire level: streak / 5, capped at 4
      streakFireLevel.value = Math.min(Math.floor(newStreak / 5), 4);
      streak.value = newStreak;
    } else {
      streak.value = 0;
      streakFireLevel.value = 0;
      if (mode.value === "timed") {
        timeLeft.value = Math.max(0, timeLeft.value - 2);
      }
      // Store wrong question for error bank
      const wrongQ = { a: q.a, b: q.b, op: q.op, userAnswer: userAns, correctAnswer: q.answer };
      wrongQuestions.value = [...wrongQuestions.value, wrongQ];

      // Show explanation
      explanation.value = getExplanation(q, getLang());
    }

    // 音效（默认关闭）
    if (isCorrect) playCorrect(); else playWrong();

    totalTime.value = totalTime.value + elapsed;
    if (elapsed < minTime.value) minTime.value = elapsed;
    if (elapsed > maxTime.value) maxTime.value = elapsed;

    history.value = [
      ...history.value,
      {
        question: q.display || `${q.a} ${q.op} ${q.b}`,
        userAns: isNaN(userAns) ? raw : userAns,
        correctAns: q.answer,
        correct: isCorrect,
        elapsed,
      },
    ];

    const answerText = formatAnswer(q.answer);
    const lang = getLang();
    feedbackText.value =
      isCorrect
        ? `${t(lang, "correctFeedback")} (${answerText}, ${t(lang, "timeLabel", elapsed.toFixed(2))})`
        : `${t(lang, "wrongFeedback")} ${t(lang, "answerLabel", answerText)} (${t(lang, "timeLabel", elapsed.toFixed(2))})`;
    feedbackType.value = isCorrect ? "correct" : "wrong";

    inputDisabled.value = true;
    submitDisabled.value = true;
    nextDisabled.value = false;
    index.value = index.value + 1;
  }

  // ── next question ──
  function nextQuestion() {
    const type = localStorage.getItem("dmm-type") || "two-digit-addsub";
    if (index.value >= total.value && mode.value !== "free") {
      endSession();
      return;
    }
    showNextQuestion(type);
  }

  // ── end session ──
  function endSession() {
    // 幂等：限时到点时已经结算过一次，之后再点「查看结果」不能重复写一条历史记录
    if (isFinished.value) return;
    clearTimer();
    inputDisabled.value = true;
    submitDisabled.value = true;
    nextDisabled.value = true;
    isFinished.value = true;

    // 收尾：停语音 + 结算音效
    stopSpeaking();
    playFinish();

    // Save stats
    const acc = answered.value > 0 ? correct.value / answered.value : 0;
    const newStat = {
      date: Date.now(),
      mode: mode.value,
      total: answered.value,
      correct: correct.value,
      accuracy: acc,
      avgTime: answered.value > 0 ? totalTime.value / answered.value : 0,
      maxStreak: maxStreak.value,
    };
    const stats = loadStatsHistory();
    stats.push(newStat);
    saveJSON(STATS_KEY, stats.slice(-15));
    bumpStatsRev(); // 让已挂载的统计视图同步刷新

    // Save errors
    const wrong = wrongQuestions.value;
    if (wrong.length > 0) {
      const bank = loadErrorBank();
      bank.push({ session: Date.now(), errors: wrong });
      saveJSON(ERRORS_KEY, bank.slice(-3));
    }

    // Check achievements
    checkAchievements(newStat, wrong.length);

    // Confetti on high accuracy
    if (acc > 0.9 && answered.value >= 5) {
      showConfetti.value = true;
      setTimeout(() => { showConfetti.value = false; }, 2500);
    }

    // Save daily challenge streak
    if (mode.value === "daily" && acc === 1) {
      const days = loadStreakDays();
      const today = new Date().toISOString().slice(0, 10);
      if (!days.includes(today)) {
        days.push(today);
        saveJSON(STREAK_KEY, days);
      }
    }
  }

  // ── achievements ──
  function checkAchievements(stat, wrongCount) {
    const unlocked = loadAchievements();
    const now = Date.now();
    const newUnlocks = [];

    const unlock = (id) => {
      if (!unlocked.find((a) => a.id === id)) {
        unlocked.push({ id, unlockedAt: now });
        newUnlocks.push(id);
      }
    };

    // 全对王: 100% accuracy && >= 10 questions
    if (stat.accuracy === 1 && stat.total >= 10) unlock("perfectionist");
    // 稳如泰山: streak >= 20
    if (maxStreak.value >= 20) unlock("steady");
    // 速度之星 (timed): correct >= 30 in timed mode
    if (mode.value === "timed" && correct.value >= 30) unlock("speed-star");
    // 闪电侠: avg time < 3s in timed mode
    if (mode.value === "timed" && stat.avgTime < 3 && correct.value >= 5) unlock("lightning");
    // 夜猫子: play between 23:00-05:00
    const hour = new Date().getHours();
    if (hour >= 23 || hour < 5) unlock("night-owl");
    // 完美主义: daily challenge all correct
    if (mode.value === "daily" && stat.accuracy === 1 && stat.total === 20) {
      unlock("perfect-daily");
    }
    // 连胜勋章: 7 consecutive daily challenge days
    if (mode.value === "daily") {
      const days = loadStreakDays();
      // Check if last 7 days are in streak
      const today = new Date();
      let streakCount = 0;
      for (let i = 0; i < 7; i++) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        if (days.includes(key)) streakCount++;
        else break;
      }
      if (streakCount >= 7) unlock("streak-7");
    }
    // 收藏家: all other achievements
    const allOthers = ["perfectionist", "steady", "speed-star", "lightning", "night-owl", "perfect-daily", "streak-7"];
    if (allOthers.every((id) => unlocked.find((a) => a.id === id))) {
      unlock("collector");
    }

    if (newUnlocks.length > 0) {
      saveJSON(ACHV_KEY, unlocked);
    }
    return newUnlocks;
  }

  // ── retry errors from last session ──
  function retryErrors() {
    startPractice("error-review");
  }

  // ── cleanup ──
  onScopeDispose(() => { clearTimer(); stopSpeaking(); });

  return {
    // state
    mode,
    question,
    index,
    total,
    streak,
    maxStreak,
    answered,
    correct,
    totalTime,
    minTime,
    maxTime,
    feedbackText,
    feedbackType,
    inputDisabled,
    submitDisabled,
    nextDisabled,
    answerValue,
    isFinished,
    timeLeft,
    history,
    wrongQuestions,
    explanation,
    streakFireLevel,
    showConfetti,
    // methods
    startPractice,
    submitAnswer,
    nextQuestion,
    endSession,
    retryErrors,
  };
}
