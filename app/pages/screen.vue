<script setup lang="ts">
// 投影幕：16:9 大字畫面，沒有任何操作按鈕。
import confetti from 'canvas-confetti'
import ReactionLayer from '~/components/ReactionLayer.vue'

const conn = useGame(() => ({ role: 'screen' }))
const { pub, serverNow } = conn
const remaining = useCountdown(conn)
const layer = ref<InstanceType<typeof ReactionLayer> | null>(null)
conn.onReact((r) => layer.value?.add(r.emoji, r.name, r.vip))

const joinUrl = ref('')
onMounted(() => (joinUrl.value = `${location.origin}/`))

const phase = computed(() => pub.value?.phase ?? 'lobby')
const q = computed(() => pub.value?.question ?? null)
const res = computed(() => pub.value?.result ?? null)
const prepareLeft = computed(() => {
  const end = pub.value?.phaseEndsAt
  return end ? Math.max(1, Math.ceil((end - serverNow.value) / 1000)) : 0
})

const rule = computed(() => {
  if (!q.value) return ''
  if (q.value.type === 'A') return '選出正確答案'
  if (q.value.type === 'B') return q.value.survive === 'minority' ? '少數存活：選人少的那邊' : '多數存活：選人多的那邊'
  return `跟 👑 ${q.value.vipName} 選一樣`
})
const vipOfQ = computed(() => (q.value?.type === 'C' ? pub.value?.vips.find((v) => v.name === q.value?.vipName) ?? null : null))

// 公布動畫：先顯示長條，再揭曉存活的一方
const revealStep = ref(0)
let revealTimers: ReturnType<typeof setTimeout>[] = []
watch(
  () => (phase.value === 'reveal' ? `${q.value?.index}` : null),
  (k) => {
    revealTimers.forEach(clearTimeout)
    revealTimers = []
    revealStep.value = 0
    if (k === null) return
    const suspense = q.value?.type === 'C' ? 2200 : 1200
    revealTimers.push(setTimeout(() => (revealStep.value = 1), 300))
    revealTimers.push(setTimeout(() => (revealStep.value = 2), 300 + suspense))
  },
  { immediate: true },
)
const pct = (n: number) => {
  const r = res.value
  if (!r) return 0
  const total = r.counts.A + r.counts.B
  return total ? Math.round((n / total) * 100) : 0
}

const eliminatedSet = computed(() => new Set(revealStep.value >= 2 ? res.value?.eliminated ?? [] : []))

watch(phase, (p) => {
  if (p !== 'finished') return
  const end = Date.now() + 2500
  const frame = () => {
    confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0 }, colors: ['#f5c451', '#e5484d', '#ffffff'] })
    confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1 }, colors: ['#f5c451', '#e5484d', '#ffffff'] })
    if (Date.now() < end) requestAnimationFrame(frame)
  }
  frame()
})

const nameSize = computed(() => {
  const n = pub.value?.playerCount ?? 0
  return n > 50 ? 'text-base' : n > 30 ? 'text-lg' : 'text-xl'
})
</script>

<template>
  <div class="relative flex h-dvh flex-col overflow-hidden bg-festive p-[3vh]">
    <ReactionLayer ref="layer" />

    <!-- 頂部資訊 -->
    <header class="flex items-center justify-between text-[2.2vh] text-white/70">
      <span class="font-black text-gold">🎯 殘酷二選一</span>
      <span v-if="q && phase !== 'lobby' && phase !== 'finished'">第 {{ q.index + 1 }} / {{ q.total }} 題・{{ q.roundTitle }}</span>
      <span v-if="pub && phase !== 'lobby'">存活 <b class="text-[3vh] text-gold">{{ pub.aliveCount }}</b> / {{ pub.playerCount }}</span>
      <span v-if="conn.status.value !== 'open'" class="rounded-full bg-ember px-3 text-white">連線中斷</span>
    </header>

    <!-- 大廳 -->
    <section v-if="phase === 'lobby'" class="grid flex-1 grid-cols-[auto_1fr] items-center gap-[4vw] px-[2vw]">
      <div class="flex flex-col items-center gap-4">
        <h1 class="text-[8vh] leading-none font-black text-gold text-shadow-gold">殘酷二選一</h1>
        <QrCode v-if="joinUrl" :value="joinUrl" :size="320" />
        <p class="text-[2.6vh] text-white/80">手機掃描加入・{{ joinUrl.replace(/^https?:\/\//, '').replace(/\/$/, '') }}</p>
      </div>
      <div class="flex h-full flex-col py-[3vh]">
        <p class="mb-4 text-[4vh] font-bold">已加入 <span class="text-gold">{{ pub?.playerCount ?? 0 }}</span> 人</p>
        <div class="flex flex-wrap content-start gap-2 overflow-hidden">
          <span
            v-for="p in pub?.players ?? []" :key="p.id"
            class="animate-pop rounded-full bg-white/10 px-4 py-1.5" :class="nameSize"
          >{{ p.name }}</span>
        </div>
      </div>
    </section>

    <!-- 關卡轉場 -->
    <section v-else-if="phase === 'round_intro'" class="flex flex-1 flex-col items-center justify-center gap-[4vh] text-center">
      <p class="animate-rise text-[3vh] tracking-[0.5em] text-white/60">NEXT ROUND</p>
      <h2 class="animate-pop text-[12vh] font-black text-gold text-shadow-gold">{{ pub?.round?.title }}</h2>
      <p class="animate-rise text-[4.5vh] text-white/85">{{ pub?.round?.description }}</p>
    </section>

    <!-- 準備 -->
    <section v-else-if="phase === 'prepare' && q" class="flex flex-1 flex-col items-center justify-center gap-[3vh] text-center">
      <p class="text-[4vh] text-white/70">第 {{ q.index + 1 }} 題・{{ rule }}</p>
      <div :key="prepareLeft" class="animate-pop text-[24vh] leading-none font-black text-gold text-shadow-gold">{{ prepareLeft }}</div>
    </section>

    <!-- 作答、等待、公布 -->
    <section v-else-if="(phase === 'answering' || phase === 'judging' || phase === 'reveal') && q" class="flex flex-1 flex-col gap-[2.5vh] pt-[2vh]">
      <div class="flex items-start gap-[3vw]">
        <div class="flex-1">
          <span class="rounded-full bg-white/10 px-4 py-1 text-[2.4vh]">{{ rule }}</span>
          <h2 class="mt-[2vh] text-[6vh] leading-tight font-black">{{ q.text }}</h2>
        </div>
        <CountdownRing v-if="phase === 'answering'" :remaining="remaining" :total="q.seconds" :size="170" />
      </div>

      <div class="grid flex-1 grid-cols-[1fr_auto] gap-[3vw]">
        <div class="flex flex-col gap-[2.5vh]">
          <img v-if="q.image" :src="q.image" class="max-h-[28vh] self-start rounded-2xl object-contain" alt="">
          <div class="grid flex-1 grid-cols-2 gap-[2vw]">
            <div
              v-for="c in (['A', 'B'] as const)" :key="c"
              class="relative flex flex-col justify-between overflow-hidden rounded-[3vh] border-[0.6vh] p-[3vh] transition-all duration-700"
              :class="[
                c === 'A' ? 'border-sky/70 bg-sky/10' : 'border-ember/70 bg-ember/10',
                revealStep >= 2 && res?.winner === c ? 'scale-[1.03] ring-[0.8vh] ring-gold' : '',
                revealStep >= 2 && res?.winner && res.winner !== c ? 'opacity-30 grayscale' : '',
              ]"
            >
              <!-- 比例長條 -->
              <div
                v-if="phase === 'reveal' && res"
                class="absolute inset-x-0 bottom-0 transition-all duration-1000 ease-out"
                :class="c === 'A' ? 'bg-sky/30' : 'bg-ember/30'"
                :style="{ height: revealStep >= 1 ? `${pct(res.counts[c])}%` : '0%' }"
              />
              <div class="relative flex items-center gap-[1.5vw]">
                <span class="grid size-[8vh] shrink-0 place-items-center rounded-full text-[5vh] font-black" :class="c === 'A' ? 'bg-sky text-ink' : 'bg-ember'">{{ c }}</span>
                <span class="text-[5vh] leading-tight font-bold">{{ c === 'A' ? q.optionA : q.optionB }}</span>
              </div>
              <img v-if="c === 'A' ? q.imageA : q.imageB" :src="(c === 'A' ? q.imageA : q.imageB)!" class="relative max-h-[18vh] self-center rounded-xl" alt="">
              <div v-if="phase === 'reveal' && res && revealStep >= 1" class="relative animate-rise text-right">
                <span class="text-[9vh] font-black tabular-nums">{{ res.counts[c] }}</span>
                <span class="text-[3vh] text-white/70"> 人・{{ pct(res.counts[c]) }}%</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 右側：作答進度／結果 -->
        <aside class="flex w-[22vw] flex-col gap-[2vh]">
          <template v-if="phase === 'answering' || phase === 'judging'">
            <div class="rounded-[2vh] bg-white/5 p-[2.5vh] text-center">
              <p class="text-[2.4vh] text-white/60">已作答</p>
              <p class="text-[8vh] leading-none font-black text-gold tabular-nums">{{ pub?.answeredCount }}</p>
              <p class="text-[2.2vh] text-white/50">存活 {{ pub?.aliveCount }} 人</p>
            </div>
            <div v-if="vipOfQ" class="rounded-[2vh] border-2 border-gold/50 bg-gold/10 p-[2.5vh] text-center">
              <img v-if="vipOfQ.photo" :src="vipOfQ.photo" class="mx-auto mb-2 size-[12vh] rounded-full object-cover" alt="">
              <p class="text-[3vh] font-bold text-gold">👑 {{ vipOfQ.name }}</p>
              <p class="mt-1 text-[2.6vh]" :class="vipOfQ.answered ? 'text-jade animate-pop' : 'text-white/50'">
                {{ vipOfQ.answered ? '已作答 🔒' : '思考中…' }}
              </p>
            </div>
            <p v-if="phase === 'judging'" class="text-center text-[2.6vh] text-white/70">等待主持人…</p>
          </template>

          <template v-else-if="res">
            <div v-if="q.type === 'C'" class="rounded-[2vh] border-2 border-gold/50 bg-gold/10 p-[2.5vh] text-center">
              <img v-if="vipOfQ?.photo && revealStep >= 2" :src="vipOfQ.photo" class="animate-pop mx-auto mb-2 size-[14vh] rounded-full object-cover" alt="">
              <p class="text-[3vh] font-bold text-gold">👑 {{ res.vipName }} 選了</p>
              <p v-if="revealStep >= 2 && res.vipChoice" class="animate-pop text-[10vh] leading-none font-black" :class="res.vipChoice === 'A' ? 'text-sky' : 'text-ember'">{{ res.vipChoice }}</p>
              <p v-else class="animate-pulse text-[8vh] leading-none">🥁</p>
              <p v-if="res.hostPicked && revealStep >= 2" class="text-[2vh] text-white/50">（主持人代選）</p>
            </div>
            <div v-if="revealStep >= 2" class="animate-rise rounded-[2vh] bg-white/5 p-[2.5vh] text-center">
              <template v-if="res.outcome === 'void'">
                <p class="text-[4vh] font-black text-gold">全員淘汰</p>
                <p class="text-[3vh]">本題作廢，全員復活！</p>
              </template>
              <template v-else>
                <p v-if="res.outcome === 'tie'" class="text-[3vh] font-bold text-gold">平手！作答者全部存活</p>
                <p class="text-[2.4vh] text-white/60">本題淘汰</p>
                <p class="text-[8vh] leading-none font-black text-ember tabular-nums">{{ res.eliminated.length }}</p>
                <p class="mt-2 text-[2.4vh] text-white/60">剩下 <b class="text-[3.5vh] text-jade">{{ res.aliveAfter }}</b> 人</p>
              </template>
            </div>
            <div v-if="revealStep >= 2 && pub?.targetReached" class="animate-pop rounded-[2vh] bg-gold p-[2vh] text-center text-[2.8vh] font-black text-ink">
              🎯 已達 {{ res.aliveAfter }} 人，可進入實體活動！
            </div>
          </template>
        </aside>
      </div>

      <!-- 公布時的玩家牆：淘汰者熄滅 -->
      <div v-if="phase === 'reveal' && revealStep >= 2" class="flex max-h-[16vh] flex-wrap gap-1.5 overflow-hidden">
        <span
          v-for="p in pub?.players ?? []" :key="p.id"
          class="rounded-full px-3 py-0.5 text-[1.8vh] transition-all duration-700"
          :class="eliminatedSet.has(p.name) ? 'animate-shake bg-ember/40 text-white/70 line-through' : p.status === 'alive' ? 'bg-jade/20 text-jade' : 'bg-white/5 text-white/25'"
        >{{ p.name }}</span>
      </div>
    </section>

    <!-- 待命 -->
    <section v-else-if="phase === 'standby'" class="grid flex-1 place-items-center text-[5vh] text-white/70">準備下一題…</section>

    <!-- 結算 -->
    <section v-else-if="phase === 'finished' && pub?.summary" class="grid flex-1 grid-cols-[1fr_28vw] gap-[3vw] pt-[2vh]">
      <div class="flex flex-col">
        <h2 class="animate-pop text-[8vh] font-black text-gold text-shadow-gold">🏆 存活者 {{ pub.summary.survivors.length }} 人</h2>
        <div class="mt-[3vh] flex flex-wrap content-start gap-[1.5vh]">
          <span
            v-for="(n, i) in pub.summary.survivors" :key="n"
            class="animate-pop rounded-[1.5vh] border-2 border-gold/60 bg-gold/15 px-[2vw] py-[1.2vh] text-[4vh] font-bold"
            :style="{ animationDelay: `${i * 120}ms` }"
          >{{ n }}</span>
        </div>
      </div>
      <aside class="flex flex-col gap-[2vh] overflow-hidden">
        <div v-for="f in pub.summary.vipFans" :key="f.vipId" class="rounded-[2vh] bg-white/5 p-[2.5vh]">
          <p class="mb-2 text-[2.8vh] font-bold text-gold">最懂 👑 {{ f.vipName }} 的人</p>
          <ol class="space-y-1 text-[2.4vh]">
            <li v-for="(r, i) in f.ranking.slice(0, 5)" :key="r.name" class="flex justify-between">
              <span>{{ ['🥇', '🥈', '🥉', '4.', '5.'][i] }} {{ r.name }}</span>
              <span class="text-white/60">{{ r.matches }} 題</span>
            </li>
            <li v-if="!f.ranking.length" class="text-white/50">還沒有人跟他選得一樣</li>
          </ol>
        </div>
        <div class="rounded-[2vh] bg-white/5 p-[2.5vh]">
          <p class="mb-2 text-[2.8vh] font-bold text-gold">各題最快答對</p>
          <ol class="space-y-1 text-[2.2vh]">
            <li v-for="x in pub.summary.questions.filter((x) => x.fastest).slice(-6)" :key="x.index" class="flex justify-between gap-2">
              <span class="truncate text-white/60">Q{{ x.index + 1 }}</span>
              <span class="truncate">⚡ {{ x.fastest }}</span>
            </li>
          </ol>
        </div>
      </aside>
    </section>
  </div>
</template>
