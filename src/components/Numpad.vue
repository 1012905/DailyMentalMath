<script setup>
import { ref, watch } from "vue";
import { t } from "../lib/i18n.js";
import { unlockAudio } from "../lib/feedback.js";

const props = defineProps({
  disabled: { type: Boolean, default: false },
  lang: { type: String, default: "zh" },
});

const model = defineModel({ type: String });

/* 父级把值传回来要等一次重渲染，连点按键时若直接读 model 会拿到上一键之前的旧值，
   拼出错误答案。这里同步镜像一份当前值：外部一变立刻跟上，本组件每写一次就地更新。 */
const draft = ref(model.value ?? "");
watch(() => model.value, (v) => { draft.value = v ?? "" }, { flush: "sync" });

/* 触屏判定与答题面板保持一致：桌面以物理键盘为主输入，移动端显示屏幕键盘 */
const isTouchDevice = () =>
  typeof window !== "undefined" &&
  (navigator.maxTouchPoints > 0 ||
    "ontouchstart" in window ||
    window.matchMedia?.("(pointer: coarse)")?.matches === true);

function handleInput(val) {
  if (props.disabled) return;
  const current = draft.value;
  // 在真实用户手势里解锁音频（浏览器自动播放策略要求）
  unlockAudio();
  // 触感反馈（仅支持的设备生效，失败静默）
  try { navigator.vibrate?.(8); } catch {}
  if (val === "del") {
    write(current.slice(0, -1));
  } else if (val === ".") {
    if (!current.includes(".")) {
      write(current + ".");
    }
  } else {
    write(current + val);
  }
}

function write(next) {
  draft.value = next;
  model.value = next;
}

const buttons = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  [".", "0", "del"],
];
</script>

<template>
  <div v-if="isTouchDevice()" class="numpad" role="group" :aria-label="t(lang, 'ariaNumpad')">
    <div v-for="row in buttons" :key="row.join('')" class="numpad-row">
      <button
        v-for="btn in row"
        :key="btn"
        class="numpad-btn"
        :class="{ 'numpad-btn-del': btn === 'del', 'numpad-btn-dot': btn === '.' }"
        @click="handleInput(btn)"
        :disabled="disabled"
        type="button"
        :aria-label="btn === 'del' ? t(lang, 'ariaDelete') : btn"
      >{{ btn === "del" ? "⌫" : btn }}</button>
    </div>
  </div>
</template>
