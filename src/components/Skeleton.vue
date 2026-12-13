<!-- 🦴 骨架屏组件 — 首屏加载占位动画 -->
<script setup>
// 作为 defineAsyncComponent 的 loadingComponent 时，面板自身的 props 会作为 attrs
// 落进来；骨架是多根 fragment 无处继承，声明忽略以免每次加载都刷一条 Vue 告警。
defineOptions({ inheritAttrs: false })
</script>
<template>
  <div class="section-card skeleton-card">
    <div class="skeleton-line skeleton-title" style="width:40%;" />
    <div class="skeleton-line skeleton-body" />
    <div class="skeleton-line skeleton-body" />
    <div class="skeleton-line skeleton-body skeleton-body--short" />
  </div>
  <div class="section-card skeleton-card">
    <div class="skeleton-line skeleton-title" style="width:55%;" />
    <div class="skeleton-line skeleton-body" />
    <div class="skeleton-line skeleton-body skeleton-body--short" />
  </div>
  <div style="display:flex;gap:8px;margin-top:8px;">
    <div class="skeleton-circle" :style="{ width: 48, height: 48 }" />
    <div style="flex:1;">
      <div class="skeleton-line skeleton-title" style="width:30%;" />
      <div class="skeleton-line skeleton-body" />
    </div>
  </div>
</template>
