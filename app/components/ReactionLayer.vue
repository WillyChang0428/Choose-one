<script setup lang="ts">
// 投影幕上飄浮的表情。同時最多顯示 MAX 個，超過的直接丟棄，避免畫面卡頓。
const MAX = 40
interface Item { id: number; emoji: string; name: string; vip: boolean; left: number; drift: number }
const items = ref<Item[]>([])
let seq = 0

function add(emoji: string, name: string, vip: boolean) {
  if (items.value.length >= MAX) return
  const id = ++seq
  items.value.push({ id, emoji, name, vip, left: 5 + Math.random() * 90, drift: (Math.random() - 0.5) * 160 })
  setTimeout(() => (items.value = items.value.filter((i) => i.id !== id)), 3300)
}
defineExpose({ add })
</script>

<template>
  <div class="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden="true">
    <div
      v-for="i in items" :key="i.id"
      class="float-up absolute bottom-0 flex flex-col items-center"
      :style="{ left: `${i.left}%`, '--drift': `${i.drift}px` }"
    >
      <span :class="i.vip ? 'text-8xl' : 'text-6xl'">{{ i.emoji }}</span>
      <span class="mt-1 rounded-full px-3 py-0.5 text-sm font-bold" :class="i.vip ? 'bg-ink text-cream' : 'bg-card text-ink-2'">
        {{ i.name }}
      </span>
    </div>
  </div>
</template>
