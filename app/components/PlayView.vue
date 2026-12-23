<script setup lang="ts">
// 手機遊玩畫面，一般玩家與指定人物共用。
import type { Choice } from '~~/shared/types'
import type { GameConn } from '~/composables/useGame'

const props = defineProps<{ conn: GameConn }>()
const { pub, me, serverNow } = props.conn
const remaining = useCountdown(props.conn)

const isVip = computed(() => me.value?.kind === 'vip')
const isOut = computed(() => me.value?.status === 'out')
const q = computed(() => pub.value?.question ?? null)
const phase = computed(() => pub.value?.phase ?? 'lobby')

// 本題剛被淘汰？
const justOut = computed(() =>
  phase.value === 'reveal' && !!me.value && !isVip.value && !!pub.value?.result?.eliminated.includes(me.value.name))

const canReact = computed(() => {
  if (!pub.value?.settings.reactions || me.value?.muted) return false
  if (isVip.value) return true
  return phase.value === 'lobby' || phase.value === 'finished' || isOut.value
})

const prepareLeft = computed(() => {
  const end = pub.value?.phaseEndsAt
  return end ? Math.max(1, Math.ceil((end - serverNow.value) / 1000)) : 0
})

const rule = computed(() => {
  if (!q.value) return ''
  if (q.value.type === 'A') return '選出正確答案'
  if (q.value.type === 'B') return q.value.survive === 'minority' ? '選人少的那邊才能存活' : '選人多的那邊才能存活'
  return `選得和 👑 ${q.value.vipName} 一樣才能存活`
})

// 預先載入圖片
watch(q, (nq) => {
  for (const src of [nq?.image, nq?.imageA, nq?.imageB]) if (src) new Image().src = src
})

// 震動回饋（只有 Android 支援）
watch(phase, (p) => {
  if (p !== 'reveal' || isVip.value) return
  if (justOut.value) vibrate([80, 60, 200])
  else if (me.value?.status === 'alive' && pub.value?.result?.outcome !== 'void') vibrate(60)
})

const pending = ref<Choice | null>(null)
watch(() => pub.value?.question?.index, () => (pending.value = null))
function pick(c: Choice) {
  if (me.value?.answered || pending.value || phase.value !== 'answering') return
  pending.value = c
  vibrate(30)
  if (!props.conn.send({ t: 'answer', choice: c })) pending.value = null
}
// 重連後以伺服器為準：如果剛才的作答沒送到，解除鎖定讓玩家重按
watch(props.conn.status, (st) => {
  if (st === 'open') pending.value = null
})
const chosen = computed<Choice | null>(() => me.value?.choice ?? (isVip.value ? null : pending.value))
const locked = computed(() => !!me.value?.answered || !!pending.value)

function react(emoji: string) {
  props.conn.send({ t: 'react', emoji })
}

const mySummary = computed(() => pub.value?.summary?.players.find((p) => p.id === me.value?.id) ?? null)
</script>

<template>
  <div
    class="flex min-h-dvh flex-col bg-festive px-4 pb-6"
    :class="{ 'animate-urgent': phase === 'answering' && remaining <= 5 && !locked && !isOut }"
    style="padding-top: max(env(safe-area-inset-top), 12px)"
  >
    <!-- 頂部 -->
    <header class="flex items-center justify-between py-2 text-sm">
      <span class="truncate font-bold" :class="isVip ? 'text-gold' : 'text-white/80'">
        {{ isVip ? '👑 ' : '' }}{{ me?.name }}
      </span>
      <span v-if="isOut && phase !== 'finished'" class="rounded-full bg-white/10 px-3 py-1 text-white/60">👻 觀戰中</span>
      <span v-else-if="pub && phase !== 'lobby'" class="text-white/60">存活 {{ pub.aliveCount }} / {{ pub.playerCount }}</span>
      <span v-else-if="pub" class="text-white/60">{{ pub.playerCount }} 人已加入</span>
    </header>

    <main class="flex flex-1 flex-col">
      <!-- 大廳 -->
      <section v-if="phase === 'lobby'" class="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <div class="text-7xl animate-glow">🎯</div>
        <h1 class="text-3xl font-black text-gold">殘酷二選一</h1>
        <p class="text-white/70">{{ isVip ? '你是本場的特別來賓，不會被淘汰' : '已加入，等待主持人開始…' }}</p>
      </section>

      <!-- 關卡轉場 -->
      <section v-else-if="phase === 'round_intro'" class="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <h2 class="animate-pop text-4xl font-black text-gold text-shadow-gold">{{ pub?.round?.title }}</h2>
        <p class="animate-rise text-xl text-white/80">{{ pub?.round?.description }}</p>
      </section>

      <!-- 準備 -->
      <section v-else-if="phase === 'prepare' && q" class="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <p class="text-lg text-white/60">第 {{ q.index + 1 }} 題</p>
        <div :key="prepareLeft" class="animate-pop text-8xl font-black text-gold">{{ prepareLeft }}</div>
        <p class="rounded-full bg-white/10 px-4 py-1 text-sm">{{ rule }}</p>
      </section>

      <!-- 作答／等待判定 -->
      <section v-else-if="(phase === 'answering' || phase === 'judging') && q" class="flex flex-1 flex-col gap-4">
        <div class="flex items-center justify-between">
          <span class="rounded-full bg-white/10 px-3 py-1 text-xs">{{ rule }}</span>
          <CountdownRing v-if="phase === 'answering'" :remaining="remaining" :total="q.seconds" :size="64" />
        </div>
        <h2 class="text-2xl leading-snug font-bold">{{ q.text }}</h2>
        <img v-if="q.image" :src="q.image" class="max-h-48 w-full rounded-xl object-contain" alt="">
        <p v-if="isOut" class="text-sm text-white/50">你已被淘汰，作答只算統計，不影響結果</p>
        <p v-if="isVip && q.type === 'C'" class="text-sm text-gold">這題大家要猜你的選擇！</p>

        <div class="mt-auto grid gap-3">
          <button
            v-for="c in (['A', 'B'] as const)" :key="c"
            class="relative min-h-28 rounded-3xl border-4 p-4 text-left text-xl font-bold transition duration-200"
            :class="[
              c === 'A' ? 'border-sky/60 bg-sky/15' : 'border-ember/60 bg-ember/15',
              chosen === c ? 'scale-[1.03] ring-4 ring-gold' : '',
              locked && chosen !== c ? 'opacity-35 scale-95' : '',
              !locked && phase === 'answering' ? 'active:scale-95' : '',
            ]"
            :disabled="locked || phase !== 'answering'"
            @click="pick(c)"
          >
            <span class="mr-2 inline-grid size-9 place-items-center rounded-full font-black" :class="c === 'A' ? 'bg-sky text-ink' : 'bg-ember text-white'">{{ c }}</span>
            {{ c === 'A' ? q.optionA : q.optionB }}
            <img v-if="c === 'A' ? q.imageA : q.imageB" :src="(c === 'A' ? q.imageA : q.imageB)!" class="mt-2 max-h-24 rounded-lg" alt="">
            <span v-if="chosen === c" class="animate-pop absolute top-3 right-4 text-3xl">✅</span>
          </button>
        </div>
        <p v-if="locked" class="animate-rise text-center text-lg font-bold text-gold">
          🔒 已鎖定{{ isVip ? '（選擇不會顯示在畫面上）' : '' }}
        </p>
        <p v-else-if="phase === 'answering'" class="text-center text-white/50">按下就不能更改喔</p>
        <p v-if="phase === 'judging'" class="text-center text-white/70">等待結果…</p>
      </section>

      <!-- 公布 -->
      <section v-else-if="phase === 'reveal' && pub?.result && q" class="flex flex-1 flex-col items-center justify-center gap-5 text-center">
        <template v-if="pub.result.outcome === 'void'">
          <div class="animate-pop text-7xl">🔄</div>
          <h2 class="text-3xl font-black text-gold">全員淘汰，本題作廢！</h2>
          <p class="text-white/70">大家都復活了</p>
        </template>
        <template v-else-if="isVip">
          <div class="animate-pop text-7xl">👑</div>
          <h2 class="text-2xl font-bold">本題淘汰 {{ pub.result.eliminated.length }} 人</h2>
        </template>
        <template v-else-if="justOut">
          <div class="animate-shatter text-8xl">💔</div>
          <h2 class="animate-shake text-4xl font-black text-ember">淘汰！</h2>
          <p class="text-white/70">別難過，接下來可以送表情幫大家加油</p>
        </template>
        <template v-else-if="me?.status === 'alive'">
          <div class="animate-pop text-8xl animate-glow">🎉</div>
          <h2 class="animate-rise text-4xl font-black text-jade">存活！</h2>
        </template>
        <template v-else>
          <div class="text-6xl">👻</div>
          <h2 class="text-2xl font-bold">本題淘汰 {{ pub.result.eliminated.length }} 人</h2>
        </template>

        <div class="w-full rounded-2xl bg-white/5 p-4 text-left">
          <p v-if="pub.result.outcome === 'tie'" class="mb-2 font-bold text-gold">平手！有作答的人都存活</p>
          <p v-else-if="pub.result.winner" class="mb-2">
            存活的是
            <b :class="pub.result.winner === 'A' ? 'text-sky' : 'text-ember'">{{ pub.result.winner }}・{{ pub.result.winner === 'A' ? q.optionA : q.optionB }}</b>
            <span v-if="q.type === 'C'" class="text-white/60">（👑 {{ pub.result.vipName }} 的選擇{{ pub.result.hostPicked ? '，主持人代選' : '' }}）</span>
          </p>
          <p class="text-sm text-white/60">A：{{ pub.result.counts.A }} 人・B：{{ pub.result.counts.B }} 人・未作答：{{ pub.result.counts.none }} 人</p>
          <p class="mt-1 text-sm text-white/60">剩下 {{ pub.result.aliveAfter }} 人存活</p>
        </div>
      </section>

      <!-- 待命 -->
      <section v-else-if="phase === 'standby'" class="flex flex-1 items-center justify-center text-xl text-white/70">準備下一題…</section>

      <!-- 結算 -->
      <section v-else-if="phase === 'finished'" class="flex flex-1 flex-col items-center justify-center gap-5 text-center">
        <template v-if="isVip">
          <div class="text-7xl">👑</div>
          <h2 class="text-3xl font-black text-gold">遊戲結束</h2>
          <p class="text-white/70">共 {{ pub?.summary?.survivors.length }} 人存活</p>
        </template>
        <template v-else-if="me?.status === 'alive'">
          <div class="animate-pop text-8xl animate-glow">🏆</div>
          <h2 class="text-4xl font-black text-gold text-shadow-gold">恭喜存活到最後！</h2>
          <p class="text-white/80">請準備上台參加實體活動</p>
        </template>
        <template v-else>
          <div class="text-7xl">🎊</div>
          <h2 class="text-3xl font-black">遊戲結束</h2>
          <p v-if="mySummary?.eliminatedAt != null" class="text-white/70">你在第 {{ mySummary.eliminatedAt + 1 }} 題被淘汰</p>
        </template>
        <div v-if="mySummary" class="grid w-full grid-cols-2 gap-3">
          <div class="rounded-2xl bg-white/5 p-4">
            <p class="text-sm text-white/60">存活時答對</p>
            <p class="text-3xl font-black text-gold">{{ mySummary.correct }}</p>
          </div>
          <div class="rounded-2xl bg-white/5 p-4">
            <p class="text-sm text-white/60">平均作答</p>
            <p class="text-3xl font-black text-gold">{{ mySummary.avgMs != null ? (mySummary.avgMs / 1000).toFixed(1) + 's' : '–' }}</p>
          </div>
          <div v-if="mySummary.ghostAnswered" class="col-span-2 rounded-2xl bg-white/5 p-4">
            <p class="text-sm text-white/60">如果你還在場：淘汰後答對</p>
            <p class="text-2xl font-black">{{ mySummary.ghostCorrect }} / {{ mySummary.ghostAnswered }}</p>
          </div>
        </div>
      </section>
    </main>

    <footer v-if="canReact" class="pt-4">
      <EmojiBar @react="react" />
    </footer>
  </div>
</template>
