import { ref, watchEffect } from "vue";
import { getSystemLang } from "../lib/i18n.js";

export function useLocale(storageKey = "math-lang") {
  const savedLang = localStorage.getItem(storageKey);
  const lang = ref(savedLang || getSystemLang());

  watchEffect(() => {
    document.documentElement.lang = lang.value === "en" ? "en" : "zh-CN";
    localStorage.setItem(storageKey, lang.value);
  });

  const toggleLang = () => { lang.value = lang.value === "zh" ? "en" : "zh"; };

  return { lang, toggleLang };
}
