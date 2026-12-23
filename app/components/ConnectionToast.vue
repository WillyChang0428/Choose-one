<script setup lang="ts">
import type { GameConn } from '~/composables/useGame'

const props = defineProps<{ conn: GameConn }>()
const { status, lastError, pub } = props.conn
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 top-3 z-50 flex flex-col items-center gap-2 px-4" role="status">
    <div v-if="status !== 'open' && pub" class="rounded-full bg-opt-a-deep px-4 py-2 text-sm font-bold text-white">
      連線中斷，正在重新連線…
    </div>
    <div v-if="lastError" class="animate-pop rounded-full bg-ink px-4 py-2 text-sm text-cream">{{ lastError }}</div>
  </div>
</template>
