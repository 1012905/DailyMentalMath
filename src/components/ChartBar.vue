<script setup>
import { computed } from "vue";

const props = defineProps({
  data: { type: Array, default: () => [] },
  label: { type: String, default: "" },
  unit: { type: String, default: "" },
  color: { type: String, default: "" },
});

const max = computed(() => Math.max(...props.data, 1));
</script>

<template>
  <div class="chart-container">
    <div class="chart-bars">
      <div
        v-for="(val, i) in data"
        :key="i"
        class="chart-bar-wrapper"
        :title="`${val.toFixed(1)}${unit}`"
      >
        <div
          class="chart-bar"
          :style="{ height: `${(val / max) * 100}%`, background: color }"
        />
      </div>
    </div>
    <div class="chart-label">{{ label }}</div>
  </div>
</template>
