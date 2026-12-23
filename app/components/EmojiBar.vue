<script setup lang="ts">
import { EMOJI_LABELS, EMOJIS } from '~~/shared/types'

const emit = defineEmits<{ react: [emoji: string] }>()
const bumped = ref<string | null>(null)
function tap(e: string) {
  emit('react', e)
  bumped.value = null
  requestAnimationFrame(() => (bumped.value = e))
}
</script>

<template>
  <div class="grid grid-cols-8 gap-1 rounded-[18px] bg-ink/7 p-2">
    <button
      v-for="e in EMOJIS" :key="e" type="button" :aria-label="EMOJI_LABELS[e]"
      class="h-11 rounded-xl text-2xl transition active:scale-90 active:bg-ink/10"
      :class="{ 'animate-pop': bumped === e }"
      @click="tap(e)"
    >{{ e }}</button>
  </div>
</template>
