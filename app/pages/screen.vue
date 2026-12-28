<script setup lang="ts">
// 投影幕：固定 1600×900 舞台，依視窗等比縮放；沒有任何操作按鈕。只有這個畫面會播放聲音。
import confetti from 'canvas-confetti'
import ReactionLayer from '~/components/ReactionLayer.vue'

const conn = useGame(() => ({ role: 'screen' }))
const { pub, serverNow } = conn
const remaining = useCountdown(conn)
const layer = ref<InstanceType<typeof ReactionLayer> | null>(null)
conn.onReact((r) => layer.value?.add(r.emoji, r.name, r.vip))
const sound = useScreenSound()
const paused = computed(() => !!pub.value?.paused)
// 自動進入下一步的進度條
const autoFrac = computed(() => {
  const p = pub.value
  if (!p?.autoAt || p.paused) return null
  const total = (p.phase === 'round_intro' ? p.settings.introSeconds : p.settings.revealSeconds) * 1000
  return Math.max(0, Math.min(1, (p.autoAt - serverNow.value) / total))
})

// ---- 等比縮放 ----
const scale = ref(1)
function fit() {
  scale.value = Math.min(window.innerWidth / 1600, window.innerHeight / 900)
}
const joinUrl = ref('')
onMounted(() => {
  joinUrl.value = `${location.origin}/`
  fit()
  window.addEventListener('resize', fit)
})
onBeforeUnmount(() => window.removeEventListener('resize', fit))

const phase = computed(() => pub.value?.phase ?? 'lobby')
const q = computed(() => pub.value?.question ?? null)
const res = computed(() => pub.value?.result ?? null)
const prepareLeft = computed(() => Math.max(1, Math.ceil(phaseLeftMs(conn) / 1000)))
const rule = computed(() => {
  if (!q.value) return ''
  if (q.value.type === 'A') return '選出正確答案'
  if (q.value.type === 'B') return q.value.survive === 'minority' ? '少數存活：選人少的那邊' : '多數存活：選人多的那邊'
  return `跟 ${q.value.vipName} 選一樣才能存活`
})
const vipOfQ = computed(() => (q.value?.type === 'C' ? pub.value?.vips.find((v) => v.name === q.value?.vipName) ?? null : null))

// ---- 公布動畫：先長出比例，再揭曉 ----
const revealStep = ref(0)
let revealTimers: ReturnType<typeof setTimeout>[] = []
function clearRevealTimers() {
  revealTimers.forEach(clearTimeout)
  revealTimers = []
}
watch(
  () => (phase.value === 'reveal' ? `${q.value?.index}` : null),
  (k) => {
    clearRevealTimers()
    revealStep.value = 0
    if (k === null) return
    const suspense = q.value?.type === 'C' ? 2400 : 1400
    sound.drumroll(suspense + 300)
    revealTimers.push(setTimeout(() => (revealStep.value = 1), 300))
    revealTimers.push(setTimeout(() => {
      revealStep.value = 2
      sound.ding()
    }, 300 + suspense))
    revealTimers.push(setTimeout(() => sound.playBgm('lobby'), 300 + suspense + 2500))
  },
  { immediate: true },
)
const pct = (n: number) => {
  const r = res.value
  if (!r) return 0
  const total = r.counts.A + r.counts.B
  return total ? Math.round((n / total) * 100) : 0
}
const cardState = (c: 'A' | 'B') => {
  if (phase.value !== 'reveal' || revealStep.value < 2 || !res.value) return 'normal'
  if (res.value.outcome === 'void') return 'off'
  if (!res.value.winner) return 'normal' // 平手
  return res.value.winner === c ? 'win' : 'off'
}
const eliminatedSet = computed(() => new Set(revealStep.value >= 2 ? res.value?.eliminated ?? [] : []))

// ---- 結算 ----
const fastest = computed(() => {
  const ps = pub.value?.summary?.players.filter((p) => p.avgMs != null && p.answered > 0) ?? []
  const pool = ps.some((p) => p.answered >= 2) ? ps.filter((p) => p.answered >= 2) : ps
  return pool.sort((a, b) => a.avgMs! - b.avgMs!)[0] ?? null
})
watch(phase, (p) => {
  if (p !== 'finished') return
  const end = Date.now() + 3000
  const colors = ['#D7B63D', '#CB7F69', '#A4513B', '#FFFFFF', '#3A2418']
  const frame = () => {
    confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0 }, colors })
    confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1 }, colors })
    if (Date.now() < end) requestAnimationFrame(frame)
  }
  frame()
})

// ---- 聲音 ----
watch(() => pub.value?.settings, (s) => s && sound.setSettings({ volume: s.volume, bgm: s.bgm, sfx: s.sfx }), { immediate: true, deep: true })
let finaleTimer: ReturnType<typeof setTimeout> | undefined
watch([phase, () => sound.ready.value, paused], ([p, , isPaused], [prev]) => {
  clearTimeout(finaleTimer)
  if (isPaused) {
    sound.playBgm(null)
    return
  }
  if (p !== 'reveal') clearRevealTimers()
  if (p === 'lobby' || p === 'standby') sound.playBgm('lobby')
  else if (p === 'round_intro') {
    sound.playBgm(null)
    if (prev !== p) sound.stinger()
  } else if (p === 'prepare') sound.playBgm(null)
  else if (p === 'answering' || p === 'judging') sound.playBgm('tension')
  else if (p === 'reveal') sound.playBgm(null)
  else if (p === 'finished') {
    sound.playBgm(null)
    if (prev !== p) sound.fanfare()
    finaleTimer = setTimeout(() => sound.playBgm('finale'), 3200)
  }
}, { immediate: true })
watch(prepareLeft, (n, old) => {
  if (phase.value === 'prepare' && n !== old && n > 0) sound.beep(false)
})
watch(remaining, (n, old) => {
  if (phase.value === 'answering' && n !== old && n >= 1 && n <= 5) sound.tick(n === 1)
})
watch(() => pub.value?.playerCount ?? 0, (n, old) => {
  if (phase.value === 'lobby' && n > (old ?? 0)) sound.pop()
})

const bulbs = Array.from({ length: 40 }, (_, i) => i)
</script>

<template>
  <div class="fixed inset-0 grid place-items-center overflow-hidden bg-cream" @click="sound.enable()">
    <div
      class="relative h-[900px] w-[1600px] shrink-0 overflow-hidden bg-cream text-ink"
      :style="{ transform: `scale(${scale})` }"
    >
      <ReactionLayer ref="layer" />

      <!-- 大廳 -->
      <section v-if="phase === 'lobby'" class="absolute inset-0">
        <div class="absolute inset-[18px] rounded-[28px] border-2 border-opt-b/35" aria-hidden="true" />
        <div v-for="row in ['top-2.5', 'bottom-2.5']" :key="row" class="absolute inset-x-12 flex justify-between" :class="row" aria-hidden="true">
          <span v-for="i in bulbs" :key="i" class="size-3.5 animate-blink rounded-full bg-opt-b" :style="{ animationDelay: (i + (row === 'top-2.5' ? 0 : 1)) % 2 ? '0.7s' : '0s' }" />
        </div>
        <div class="absolute inset-x-20 inset-y-16 grid grid-cols-[560px_minmax(0,1fr)] gap-20">
          <div class="flex flex-col items-center justify-center gap-7">
            <div class="flex flex-col items-center gap-2.5">
              <span class="pl-[0.6em] text-[22px] font-bold tracking-[0.6em] text-opt-a-deep">2027 尾牙</span>
              <h1 class="text-[112px] leading-none font-black whitespace-nowrap text-opt-a-deep">殘酷二選一</h1>
              <p class="mt-1.5 text-2xl text-ink-2">選錯就淘汰・撐到最後的人上台</p>
            </div>
            <div class="rounded-3xl border-[6px] border-opt-b bg-white p-[18px]">
              <QrCode v-if="joinUrl" :value="joinUrl" :size="300" />
            </div>
            <div class="flex flex-col items-center gap-1">
              <span class="text-[26px] font-bold">手機掃描，輸入暱稱加入</span>
              <span class="font-num text-xl tracking-wide text-ink-3">{{ joinUrl.replace(/^https?:\/\//, '').replace(/\/$/, '') }}</span>
            </div>
          </div>
          <div class="flex min-w-0 flex-col gap-7 pt-5">
            <div class="flex items-end justify-between border-b-2 border-opt-b/30 pb-4">
              <div class="flex items-baseline gap-4">
                <span class="text-4xl font-bold">已加入</span>
                <span class="font-num text-[120px] leading-[0.9] text-opt-a-deep">{{ pub?.playerCount ?? 0 }}</span>
                <span class="text-4xl font-bold">人</span>
              </div>
              <div class="flex items-center gap-3 pb-3 text-[22px] text-ink-2">
                <span class="size-3 animate-blink rounded-full bg-opt-a" />等待主持人開始
              </div>
            </div>
            <div class="flex flex-wrap content-start gap-3 overflow-hidden">
              <span
                v-for="p in pub?.players ?? []" :key="p.id"
                class="animate-pop rounded-full border border-ink/12 bg-ink/7 font-medium"
                :class="(pub?.playerCount ?? 0) > 48 ? 'px-4 py-1.5 text-lg' : 'px-5 py-2 text-[22px]'"
              >{{ p.name }}</span>
            </div>
            <div v-if="pub?.vips.length" class="mt-auto flex items-center gap-4 rounded-[20px] border border-opt-b/25 bg-opt-b/8 px-6 py-5">
              <Icon name="star" :size="36" class="text-opt-a-deep" />
              <span class="text-[22px] text-ink-2">特別來賓 <b class="text-opt-a-deep">{{ pub.vips.map((v) => v.name).join('、') }}</b> 已就位，猜猜他的選擇！</span>
            </div>
          </div>
        </div>
      </section>

      <template v-else>
        <!-- 頂部資訊列 -->
        <header v-if="phase !== 'finished'" class="absolute inset-x-16 top-12 flex items-center justify-between text-[22px]">
          <div class="flex items-center gap-4">
            <span class="text-[26px] font-black text-opt-a-deep">殘酷二選一</span>
            <span v-if="q" class="h-6 w-px bg-ink/25" />
            <span v-if="q" class="text-ink-2">{{ q.roundTitle }}</span>
          </div>
          <div v-if="q" class="flex items-center gap-2.5 rounded-full bg-ink/7 px-5 py-2">
            <span class="text-ink-2">第</span><span class="font-num text-3xl text-opt-a-deep">{{ q.index + 1 }}</span><span class="text-ink-2">/ {{ q.total }} 題</span>
          </div>
          <div class="flex items-baseline gap-2">
            <span class="text-ink-2">存活</span><span class="font-num text-[40px]">{{ pub?.aliveCount }}</span><span class="text-ink-3">/ {{ pub?.playerCount }}</span>
          </div>
        </header>

        <!-- 關卡轉場 -->
        <section v-if="phase === 'round_intro'" class="absolute inset-0 flex flex-col items-center justify-center gap-10 text-center">
          <p class="animate-rise pl-[0.5em] text-[28px] font-bold tracking-[0.5em] text-ink-3">NEXT ROUND</p>
          <h2 class="animate-pop text-[120px] leading-none font-black text-opt-a-deep">{{ pub?.round?.title }}</h2>
          <p class="animate-rise text-[44px] text-ink-2">{{ pub?.round?.description }}</p>
        </section>

        <!-- 準備 -->
        <section v-else-if="phase === 'prepare' && q" class="absolute inset-0 flex flex-col items-center justify-center gap-8 text-center">
          <span class="flex items-center gap-2.5 rounded-full bg-ink px-6 py-2.5 text-[28px] font-bold text-cream">
            <Icon v-if="q.type === 'C'" name="crown" :size="28" class="text-opt-b" />{{ rule }}
          </span>
          <div :key="prepareLeft" class="animate-pop font-num text-[260px] leading-none text-opt-a-deep">{{ prepareLeft }}</div>
          <p class="text-[36px] text-ink-2">第 {{ q.index + 1 }} 題</p>
        </section>

        <!-- 作答、等待、公布 -->
        <section v-else-if="(phase === 'answering' || phase === 'judging' || phase === 'reveal') && q" class="absolute inset-x-16 top-[120px] bottom-12 flex flex-col gap-6">
          <div class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-12">
            <div class="flex flex-col gap-4">
              <span class="flex items-center gap-2.5 self-start rounded-full bg-ink px-[18px] py-2 text-[22px] font-bold text-cream">
                <Icon v-if="q.type === 'C'" name="crown" :size="22" :stroke="2.4" class="text-opt-b" />{{ rule }}
              </span>
              <h1 class="leading-[1.2] font-black" :style="{ fontSize: phase === 'reveal' ? fitSize(q.text, [[20, 52], [40, 40]], 32) : fitSize(q.text, [[18, 72], [32, 56], [50, 44]], 36) }">{{ q.text }}</h1>
            </div>
            <CountdownRing v-if="phase === 'answering'" :remaining="remaining" :total="q.seconds" :size="220" />
          </div>
          <img v-if="q.image && phase !== 'reveal'" :src="q.image" class="max-h-[200px] self-start rounded-3xl object-contain" alt="">

          <div class="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_300px] gap-7">
            <!-- 選項卡 -->
            <div
              v-for="c in (['A', 'B'] as const)" :key="c"
              class="relative flex flex-col justify-between overflow-hidden rounded-[32px] border-[5px] p-9 transition-colors duration-500"
              :class="cardState(c) === 'off' ? 'border-off-line bg-off text-off-ink' : c === 'A' ? 'border-opt-a bg-opt-a text-white' : 'border-opt-b bg-opt-b text-white'"
            >
              <div
                v-if="phase === 'reveal' && res && revealStep >= 1"
                class="animate-grow absolute inset-x-0 bottom-0 origin-bottom" aria-hidden="true"
                :class="cardState(c) === 'off' ? 'bg-black/4' : 'bg-white/16'" :style="{ height: `${pct(res.counts[c])}%` }"
              />
              <div class="relative flex gap-5" :class="phase === 'reveal' ? 'items-center' : 'h-full flex-col items-start justify-between'">
                <span
                  class="grid shrink-0 place-items-center rounded-full font-num"
                  :class="[phase === 'reveal' ? 'size-20 text-[52px]' : 'size-24 text-[64px]', cardState(c) === 'off' ? 'bg-[#CFCBC3] text-[#F7F5F0]' : c === 'A' ? 'bg-white text-opt-a-deep' : 'bg-white text-opt-b-deep']"
                >{{ c }}</span>
                <span
                  class="min-w-0 leading-tight font-black"
                  :style="{ fontSize: phase === 'reveal' ? fitSize(c === 'A' ? q.optionA : q.optionB, [[10, 48], [20, 36], [36, 28]], 24) : fitSize(c === 'A' ? q.optionA : q.optionB, [[8, 64], [14, 50], [24, 40], [40, 32]], 26) }"
                >{{ c === 'A' ? q.optionA : q.optionB }}</span>
              </div>
              <img v-if="(c === 'A' ? q.imageA : q.imageB) && phase !== 'reveal'" :src="(c === 'A' ? q.imageA : q.imageB)!" class="relative max-h-40 self-center rounded-2xl" alt="">
              <div v-if="phase === 'reveal' && res && revealStep >= 1" class="relative flex items-end justify-between gap-2.5">
                <span
                  v-if="cardState(c) === 'win'"
                  class="animate-stamp mb-3.5 flex items-center gap-2 rounded-[14px] bg-ink px-5 py-2.5 text-[28px] font-black text-cream"
                ><Icon name="check" :size="28" :stroke="3" />存活</span>
                <span v-else />
                <span class="flex items-baseline gap-2.5">
                  <span class="font-num text-[140px] leading-[0.9]">{{ res.counts[c] }}</span>
                  <span class="text-3xl font-bold">人・{{ pct(res.counts[c]) }}%</span>
                </span>
              </div>
            </div>

            <!-- 側欄 -->
            <aside class="flex flex-col gap-5">
              <template v-if="phase !== 'reveal'">
                <div class="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-[28px] bg-ink/6">
                  <span class="text-[22px] text-ink-3">已作答</span>
                  <span class="font-num text-[104px] leading-none">{{ pub?.answeredCount }}</span>
                  <span class="text-xl text-ink-3">/ {{ pub?.aliveCount }} 位存活者</span>
                  <div class="mt-3 h-2.5 w-[200px] overflow-hidden rounded-full bg-ink/10">
                    <div class="h-full bg-ink transition-all duration-300" :style="{ width: `${Math.min(100, ((pub?.answeredCount ?? 0) / Math.max(1, pub?.aliveCount ?? 1)) * 100)}%` }" />
                  </div>
                </div>
                <div v-if="vipOfQ" class="flex flex-1 flex-col items-center justify-center gap-3 rounded-[28px] border-2 border-ink/25 bg-ink/6">
                  <img v-if="vipOfQ.photo" :src="vipOfQ.photo" class="size-24 rounded-full border-[3px] border-opt-a-deep object-cover" alt="">
                  <span v-else class="grid size-24 place-items-center rounded-full border-[3px] border-opt-a-deep bg-cream text-opt-a-deep"><Icon name="crown" :size="48" /></span>
                  <span class="text-[28px] font-black text-opt-a-deep">{{ vipOfQ.name }}</span>
                  <span v-if="vipOfQ.answered" class="animate-pop flex items-center gap-2 text-[22px] font-bold"><Icon name="lock" :size="22" :stroke="2.4" />已作答・保密中</span>
                  <span v-else class="text-[22px] text-ink-3">思考中…</span>
                </div>
                <p v-if="phase === 'judging'" class="text-center text-2xl text-ink-2">等待主持人…</p>
              </template>

              <template v-else-if="res">
                <div v-if="q.type === 'C'" class="flex flex-1 flex-col items-center justify-center gap-2 rounded-[28px] border-2 border-ink/25 bg-ink/6">
                  <span class="text-2xl font-black text-opt-a-deep">{{ res.vipName }} 選了</span>
                  <span v-if="revealStep >= 2 && res.vipChoice" class="animate-pop font-num text-[110px] leading-none" :class="res.vipChoice === 'A' ? 'text-opt-a-deep' : 'text-opt-b-deep'">{{ res.vipChoice }}</span>
                  <span v-else class="font-num text-[110px] leading-none text-ink/20">?</span>
                  <span v-if="res.hostPicked && revealStep >= 2" class="text-lg text-ink-3">（主持人代選）</span>
                </div>
                <div class="flex flex-1 flex-col items-center justify-center gap-1 rounded-[28px] border-2 border-ink/18 bg-ink/5">
                  <template v-if="revealStep >= 2 && res.outcome === 'void'">
                    <span class="text-4xl font-black text-opt-a-deep">全員淘汰</span>
                    <span class="text-2xl text-ink-2">本題作廢，全員復活</span>
                  </template>
                  <template v-else>
                    <span class="text-2xl text-ink-3">{{ res.outcome === 'tie' && revealStep >= 2 ? '平手・本題淘汰' : '本題淘汰' }}</span>
                    <span class="font-num text-[120px] leading-none text-ink-3">{{ revealStep >= 2 ? res.eliminated.length : '?' }}</span>
                    <span class="text-[22px] text-ink-3">含 {{ res.counts.none }} 人未作答</span>
                  </template>
                </div>
                <div class="flex flex-1 flex-col items-center justify-center gap-1 rounded-[28px] bg-ink text-cream">
                  <span class="text-2xl">剩下</span>
                  <span class="font-num text-[120px] leading-none">{{ revealStep >= 2 ? res.aliveAfter : '?' }}</span>
                  <span class="text-[22px]">人繼續挑戰</span>
                </div>
                <div v-if="revealStep >= 2 && pub?.targetReached" class="animate-pop rounded-[20px] bg-opt-a px-4 py-3 text-center text-[22px] leading-snug font-black text-white">
                  已達 {{ res.aliveAfter }} 人<br>可進入實體活動！
                </div>
              </template>
            </aside>
          </div>


          <!-- 玩家牆 -->
          <div v-if="phase === 'reveal' && revealStep >= 2" class="flex max-h-[92px] flex-wrap gap-1.5 overflow-hidden">
            <span
              v-for="p in pub?.players ?? []" :key="p.id"
              class="rounded-full px-3 py-0.5 text-base transition-colors duration-700"
              :class="eliminatedSet.has(p.name) ? 'animate-shake bg-ink/14 text-ink-2 line-through' : p.status === 'alive' ? 'bg-ink text-cream' : 'bg-ink/5 text-ink-3'"
            >{{ p.name }}</span>
          </div>
        </section>

        <!-- 待命 -->
        <section v-else-if="phase === 'standby'" class="absolute inset-0 grid place-items-center text-5xl text-ink-2">準備下一題…</section>

        <!-- 結算 -->
        <section v-else-if="phase === 'finished' && pub?.summary" class="absolute inset-x-[72px] inset-y-14 grid grid-cols-[minmax(0,1fr)_420px] gap-14">
          <div class="flex min-w-0 flex-col gap-8">
            <div class="flex items-center gap-7">
              <Icon name="trophy" :size="112" :stroke="1.6" class="text-opt-a-deep" />
              <div class="flex flex-col gap-1">
                <span class="text-[26px] font-bold tracking-[0.3em] text-ink-2">恭喜以下勇者</span>
                <h1 class="flex items-baseline gap-4 text-[88px] leading-none font-black text-opt-a-deep">
                  存活 <span class="font-num text-[120px]">{{ pub.summary.survivors.length }}</span> 人
                </h1>
              </div>
            </div>
            <div class="grid grid-cols-4 gap-4">
              <div
                v-for="(n, i) in pub.summary.survivors" :key="n"
                class="animate-rise flex items-center gap-3.5 rounded-[20px] border-2 border-opt-b/55 bg-card px-5 py-[18px]"
                :style="{ animationDelay: `${i * 80}ms` }"
              >
                <span class="w-[34px] font-num text-[26px] text-opt-a-deep">{{ String(i + 1).padStart(2, '0') }}</span>
                <span class="truncate text-[32px] font-black">{{ n }}</span>
              </div>
            </div>
            <div class="mt-auto flex items-center gap-3.5 text-[26px] text-ink-2">
              <Icon name="arrow-down" :size="30" class="text-opt-a-deep" />請以上 {{ pub.summary.survivors.length }} 位上台，進入實體決賽
            </div>
          </div>
          <aside class="flex flex-col gap-5">
            <div v-for="f in pub.summary.vipFans" :key="f.vipId" class="flex flex-col gap-4 rounded-[28px] bg-ink/6 p-7">
              <span class="flex items-center gap-2.5 text-[26px] font-black text-opt-a-deep"><Icon name="crown" :size="26" :stroke="2.4" />最懂 {{ f.vipName }} 的人</span>
              <div v-for="(r, i) in f.ranking.slice(0, 5)" :key="r.name" class="flex items-center gap-3.5 text-2xl">
                <span class="grid size-10 place-items-center rounded-full font-num text-[22px]" :class="['bg-opt-b text-ink', 'bg-[#D8D2C8] text-ink', 'bg-[#D79B6A] text-ink'][i] ?? 'bg-ink/12 text-ink'">{{ i + 1 }}</span>
                <span class="flex-1 truncate font-bold">{{ r.name }}</span>
                <span class="text-ink-3">{{ r.matches }} 題</span>
              </div>
              <p v-if="!f.ranking.length" class="text-xl text-ink-3">還沒有人跟他選得一樣</p>
            </div>
            <div v-if="fastest" class="flex flex-col gap-3.5 rounded-[28px] bg-ink/6 p-7">
              <span class="flex items-center gap-2.5 text-[26px] font-black text-opt-a-deep"><Icon name="bolt" :size="26" :stroke="2.4" />手速之王</span>
              <div class="flex items-baseline justify-between">
                <span class="text-[32px] font-black">{{ fastest.name }}</span>
                <span class="text-[22px] text-ink-3">平均 <b class="font-num text-[40px] text-ink">{{ (fastest.avgMs! / 1000).toFixed(1) }}</b> 秒</span>
              </div>
            </div>
          </aside>
        </section>
      </template>

      <span v-if="conn.status.value !== 'open'" class="absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-opt-a-deep px-4 py-1 text-lg text-white">連線中斷，重新連線中…</span>

      <!-- 自動進行倒數 -->
      <div v-if="autoFrac !== null" class="absolute inset-x-0 bottom-0 h-2 bg-ink/8" aria-hidden="true">
        <div class="h-full bg-opt-a transition-[width] duration-100 ease-linear" :style="{ width: `${autoFrac * 100}%` }" />
      </div>

      <!-- 暫停 -->
      <div v-if="paused" class="absolute inset-0 z-30 grid place-items-center bg-cream/75">
        <div class="animate-pop flex flex-col items-center gap-4 rounded-[40px] bg-ink px-20 py-12 text-cream">
          <span class="flex gap-4" aria-hidden="true"><span class="h-20 w-6 rounded-md bg-cream" /><span class="h-20 w-6 rounded-md bg-cream" /></span>
          <span class="text-[64px] font-black">暫停中</span>
          <span class="text-2xl">主持人暫停了遊戲，請稍候</span>
        </div>
      </div>
    </div>

    <!-- 啟用音效：瀏覽器規定要先點一下才能播放聲音 -->
    <button
      v-if="!sound.ready.value" type="button"
      class="fixed inset-x-0 bottom-8 mx-auto flex w-fit items-center gap-3 rounded-full bg-ink px-8 py-4 text-2xl font-bold text-cream"
      @click.stop="sound.enable()"
    ><Icon name="volume" :size="28" />點一下啟用音效</button>
  </div>
</template>
