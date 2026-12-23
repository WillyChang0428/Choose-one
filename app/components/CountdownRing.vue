<script setup lang="ts">
const props = defineProps<{ remaining: number; total: number; size?: number }>()
const size = computed(() => props.size ?? 120)
const r = 45
const circ = 2 * Math.PI * r
const frac = computed(() => (props.total > 0 ? Math.max(0, Math.min(1, props.remaining / props.total)) : 0))
const urgent = computed(() => props.remaining <= 5)
</script>

<template>
  <div class="relative inline-grid place-items-center" :style="{ width: `${size}px`, height: `${size}px` }">
    <svg viewBox="0 0 100 100" class="absolute inset-0 -rotate-90">
      <circle cx="50" cy="50" :r="r" fill="none" stroke="currentColor" stroke-width="8" class="text-white/10" />
      <circle
        cx="50" cy="50" :r="r" fill="none" stroke-width="8" stroke-linecap="round"
        :stroke="urgent ? 'var(--color-ember)' : 'var(--color-gold)'"
        :stroke-dasharray="circ" :stroke-dashoffset="circ * (1 - frac)"
        style="transition: stroke-dashoffset 0.25s linear, stroke 0.3s"
      />
    </svg>
    <span
      :key="remaining"
      class="font-black tabular-nums"
      :class="[urgent ? 'text-ember animate-tick' : 'text-gold']"
      :style="{ fontSize: `${size * 0.38}px` }"
    >{{ remaining }}</span>
  </div>
</template>
