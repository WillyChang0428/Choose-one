<script setup lang="ts">
import type { GameConn } from '~/composables/useGame'

const props = defineProps<{ conn: GameConn }>()
const { status, lastError, pub } = props.conn
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 top-3 z-50 flex flex-col items-center gap-2 px-4">
    <div v-if="status !== 'open' && pub" class="rounded-full bg-ember px-4 py-2 text-sm font-bold shadow-lg">
      連線中斷，正在重新連線…
    </div>
    <div v-if="lastError" class="animate-pop rounded-full bg-black/80 px-4 py-2 text-sm shadow-lg">{{ lastError }}</div>
  </div>
</template>
