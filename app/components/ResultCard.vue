<script setup lang="ts">
// 手機公布畫面的結果卡：存活的一方、指定人物的選擇、A／B 人數比例
import type { PublicQuestion, PublicResult } from '~~/shared/types'

const props = defineProps<{ q: PublicQuestion; res: PublicResult; dark?: boolean }>()
const total = computed(() => props.res.counts.A + props.res.counts.B)
const pctA = computed(() => (total.value ? (props.res.counts.A / total.value) * 100 : 50))
const label = computed(() => {
  if (props.q.type === 'C') return `${props.res.vipName} 選了${props.res.hostPicked ? '（主持人代選）' : ''}`
  if (props.res.outcome === 'tie') return '平手'
  return props.q.type === 'A' ? '正確答案' : '存活的是'
})
const shown = computed(() => (props.q.type === 'C' ? props.res.vipChoice : props.res.winner))
</script>

<template>
  <div class="flex flex-col gap-3 rounded-[22px] px-5 py-4" :class="dark ? 'bg-cream/10' : 'bg-ink/6'">
    <div class="flex items-center justify-between gap-3">
      <span class="shrink-0 text-[15px]" :class="dark ? 'text-cream' : 'text-ink-2'">{{ label }}</span>
      <span v-if="shown" class="flex min-w-0 items-center gap-2 text-right font-black" :style="{ fontSize: fitSize(shown === 'A' ? q.optionA : q.optionB, [[10, 18], [24, 15]], 13) }">
        <span class="grid size-7 shrink-0 place-items-center rounded-full font-num text-lg text-white" :class="shown === 'A' ? 'bg-opt-a' : 'bg-opt-b'">{{ shown }}</span>
        {{ shown === 'A' ? q.optionA : q.optionB }}
      </span>
    </div>
    <div class="flex h-3 overflow-hidden rounded-full" :class="dark ? 'bg-cream/15' : 'bg-ink/10'">
      <span class="animate-grow-x origin-left bg-opt-a" :style="{ width: `${pctA}%` }" />
      <span class="bg-opt-b" :style="{ width: `${100 - pctA}%` }" />
    </div>
    <div class="flex justify-between text-sm" :class="dark ? 'text-cream' : 'text-ink-2'">
      <span>A {{ res.counts.A }} 人</span>
      <span v-if="res.counts.none">未作答 {{ res.counts.none }} 人</span>
      <span>B {{ res.counts.B }} 人</span>
    </div>
  </div>
</template>
