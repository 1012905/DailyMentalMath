<script setup>
const particles = Array.from({ length: 50 }, (_, i) => ({
  id: i,
  left: Math.random() * 100,
  delay: Math.random() * 0.5,
  color: ["#DC4C1F", "#E0A83C", "#2E7D5B", "#3F5BA9", "#7A4E9E"][Math.floor(Math.random() * 5)],
  size: 6 + Math.random() * 8,
}));
</script>

<template>
  <div class="confetti-overlay" aria-hidden="true">
    <div
      v-for="p in particles"
      :key="p.id"
      class="confetti-piece"
      :style="{
        left: `${p.left}%`,
        'animation-delay': `${p.delay}s`,
        background: p.color,
        width: `${p.size}px`,
        height: `${p.size}px`,
      }"
    />
  </div>
</template>
