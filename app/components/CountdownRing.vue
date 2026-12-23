<script setup lang="ts">
const props = defineProps<{ remaining: number; total: number; size?: number }>()
const size = computed(() => props.size ?? 120)
const r = 44
const circ = 2 * Math.PI * r
const frac = computed(() => (props.total > 0 ? Math.max(0, Math.min(1, props.remaining / props.total)) : 0))
const urgent = computed(() => props.remaining <= 5 && props.remaining > 0)
</script>

<template>
  <div class="relative inline-grid shrink-0 place-items-center" :style="{ width: `${size}px`, height: `${size}px` }">
    <svg viewBox="0 0 100 100" class="absolute inset-0 -rotate-90" aria-hidden="true">
      <circle cx="50" cy="50" :r="r" fill="none" stroke="rgb(58 36 24 / 0.1)" stroke-width="8" />
      <circle
        cx="50" cy="50" :r="r" fill="none" stroke-width="8" stroke-linecap="round"
        :stroke="urgent ? 'var(--color-opt-a)' : 'var(--color-opt-a-deep)'"
        :stroke-dasharray="circ" :stroke-dashoffset="circ * (1 - frac)"
        style="transition: stroke-dashoffset 0.25s linear"
      />
    </svg>
    <span
      :key="remaining" class="font-num leading-none text-opt-a-deep" :class="{ 'animate-tick': urgent }"
      :style="{ fontSize: `${size * 0.46}px` }" role="timer" :aria-label="`剩下 ${remaining} 秒`"
    >{{ remaining }}</span>
  </div>
</template>
