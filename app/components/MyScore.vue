<script setup lang="ts">
// 手機公布畫面下方：目前總分與名次
defineProps<{ score: number; rank: number | null; total: number; dark?: boolean }>()
</script>

<template>
  <div class="flex items-center justify-around rounded-[22px] px-5 py-3" :class="dark ? 'bg-cream/10' : 'bg-ink/6'">
    <span class="flex items-baseline gap-1.5">目前 <b class="font-num text-3xl">{{ fmtScore(score) }}</b> 分</span>
    <span class="h-6 w-px" :class="dark ? 'bg-cream/30' : 'bg-ink/20'" />
    <span class="flex items-baseline gap-1.5">第 <b class="font-num text-3xl">{{ rank ?? '–' }}</b> 名<span class="text-sm opacity-70"> / {{ total }}</span></span>
  </div>
</template>
