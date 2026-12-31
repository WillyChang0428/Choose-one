<script setup lang="ts">
// 手機遊玩畫面，一般玩家與指定人物共用。手機不播放任何聲音，只有畫面與震動回饋。
import type { Choice } from '~~/shared/types'
import type { GameConn } from '~/composables/useGame'

const props = defineProps<{ conn: GameConn }>()
const { pub, me, serverNow } = props.conn
const remaining = useCountdown(props.conn)

const isVip = computed(() => me.value?.kind === 'vip')
const q = computed(() => pub.value?.question ?? null)
const phase = computed(() => pub.value?.phase ?? 'lobby')
const res = computed(() => pub.value?.result ?? null)

// 公布時：本題得分或沒得分
const showScored = computed(() => phase.value === 'reveal' && !isVip.value && me.value?.scored === true)
const showMissed = computed(() => phase.value === 'reveal' && !isVip.value && me.value?.scored === false)

// 作答時段不開放表情，避免干擾；指定人物隨時可以送
const canReact = computed(() => {
  if (!pub.value?.settings.reactions || me.value?.muted) return false
  if (isVip.value) return true
  return !['prepare', 'answering', 'judging'].includes(phase.value)
})

const prepareLeft = computed(() => Math.max(1, Math.ceil(phaseLeftMs(props.conn) / 1000)))

const rule = computed(() => {
  if (!q.value) return ''
  if (q.value.type === 'A') return '選出正確答案'
  if (q.value.type === 'B') return q.value.survive === 'minority' ? '選人少的那邊得分' : '選人多的那邊得分'
  return `跟 ${q.value.vipName} 選一樣得分`
})

// 預先載入圖片
watch(q, (nq) => {
  for (const src of [nq?.image, nq?.imageA, nq?.imageB]) if (src) new Image().src = src
})

// 震動回饋（只有 Android 支援）
watch(phase, (p) => {
  if (p !== 'reveal' || isVip.value) return
  if (showScored.value) vibrate([60, 40, 60])
  else if (showMissed.value) vibrate(200)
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
const prizeCount = computed(() => pub.value?.settings.prizeCount ?? 20)
const isWinner = computed(() => !!mySummary.value && mySummary.value.rank <= prizeCount.value)
const missedReason = computed(() => {
  if (!me.value?.answered) return '這題沒有作答'
  if (res.value?.outcome === 'none') return '這題沒有人答對'
  if (q.value?.type === 'C') return `和 ${res.value?.vipName} 選的不一樣`
  if (q.value?.type === 'B') return `你選了${q.value.survive === 'minority' ? '多數' : '少數'}的那邊`
  return '答錯了'
})
// 每位指定人物各自的「最懂他的人」前 3 名
const myFanRanks = computed(() => (pub.value?.summary?.vipFans ?? []).flatMap((f) => {
  const i = me.value ? f.ranking.findIndex((r) => r.name === me.value!.name) : -1
  return i >= 0 && i < 3 ? [{ rank: i + 1, vipName: f.vipName, matches: f.ranking[i]!.matches, questions: f.questions }] : []
}))

const rootClass = computed(() => {
  if (showScored.value) return 'bg-ink text-cream'
  if (showMissed.value) return 'bg-out'
  return 'bg-cream'
})
// 作答時整個畫面固定一頁高，圖片自動縮小，選項不會被擠到畫面外
const fitScreen = computed(() => (phase.value === 'answering' || phase.value === 'judging') && !!q.value && !canReact.value)
const urgent = computed(() => phase.value === 'answering' && remaining.value <= 5 && !locked.value && !isVip.value)
</script>

<template>
  <div
    class="flex flex-col gap-4 px-5 pb-6 transition-colors duration-500"
    :class="[rootClass, { 'animate-urgent': urgent }, fitScreen ? 'h-dvh' : 'min-h-dvh']"
    style="padding-top: max(env(safe-area-inset-top), 20px)"
  >
    <div v-if="pub?.paused" class="fixed inset-x-0 top-0 z-40 flex items-center justify-center gap-2 bg-ink py-3 font-bold text-cream" role="status">
      <span class="flex gap-1" aria-hidden="true"><span class="h-4 w-1.5 rounded-sm bg-cream" /><span class="h-4 w-1.5 rounded-sm bg-cream" /></span>
      主持人暫停中，請稍候
    </div>
    <!-- 頂部 -->
    <header class="flex items-center justify-between pt-2 text-sm">
      <span class="flex items-center gap-1 truncate font-bold">
        <Icon v-if="isVip" name="crown" :size="16" class="text-opt-a-deep" />{{ me?.name }}
      </span>
      <span v-if="q && phase !== 'lobby' && phase !== 'finished'" :class="showScored ? 'text-cream' : 'text-ink-3'">
        第 {{ q.index + 1 }} / {{ q.total }} 題<template v-if="!isVip">・<b :class="showScored ? 'text-cream' : 'text-ink'">{{ fmtScore(me?.score) }}</b> 分</template>
      </span>
      <span v-else-if="phase === 'finished'" class="text-ink-3">遊戲結束</span>
      <span v-else-if="pub" class="text-ink-3">{{ pub.playerCount }} 人已加入</span>
    </header>

    <main class="flex min-h-0 flex-1 flex-col">
      <!-- 大廳 -->
      <section v-if="phase === 'lobby'" class="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <span class="pl-[0.5em] text-[15px] font-bold tracking-[0.5em] text-opt-a-deep">2027 尾牙</span>
        <h1 class="text-[52px] leading-tight font-black text-opt-a-deep">殘酷二選一</h1>
        <p class="mt-4 text-ink-2">{{ isVip ? '你是本場的特別來賓，大家要猜你的選擇' : '已加入，等待主持人開始…' }}</p>
        <p v-if="!isVip" class="text-sm text-ink-3">每題答對得分（第一關答越快分數越高），積分前 {{ prizeCount }} 名有獎</p>
        <span class="mt-1 flex items-center gap-2 text-sm text-ink-3">
          <span class="size-2.5 animate-blink rounded-full bg-opt-a" />{{ pub?.playerCount }} 人已加入
        </span>
      </section>

      <!-- 關卡轉場 -->
      <section v-else-if="phase === 'round_intro'" class="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <h2 class="animate-pop text-4xl leading-tight font-black text-opt-a-deep">{{ pub?.round?.title }}</h2>
        <p class="animate-rise text-xl text-ink-2">{{ pub?.round?.description }}</p>
      </section>

      <!-- 準備 -->
      <section v-else-if="phase === 'prepare' && q" class="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <p class="text-lg text-ink-3">第 {{ q.index + 1 }} 題</p>
        <div :key="prepareLeft" class="animate-pop font-num text-9xl leading-none text-opt-a-deep">{{ prepareLeft }}</div>
        <span class="flex items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-cream">
          <Icon v-if="q.type === 'C'" name="crown" :size="16" class="text-opt-b" />{{ rule }}
        </span>
      </section>

      <!-- 作答／等待判定 -->
      <section v-else-if="(phase === 'answering' || phase === 'judging') && q" class="flex min-h-0 flex-1 flex-col gap-4">
        <div class="flex items-center justify-between gap-3">
          <span class="flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-[13px] font-bold text-cream">
            <Icon v-if="q.type === 'C'" name="crown" :size="16" :stroke="2.6" class="text-opt-b" />{{ rule }}
          </span>
          <CountdownRing v-if="phase === 'answering'" :remaining="remaining" :total="q.seconds" :size="72" />
        </div>
        <h2 class="leading-snug font-black" :style="{ fontSize: fitSize(q.text, [[20, 28], [40, 23]], 19) }">{{ q.text }}</h2>
        <img v-if="q.image" :src="q.image" class="max-h-44 min-h-0 w-full flex-1 rounded-[20px] object-contain" alt="">
        <p v-if="isVip && q.type === 'C' && q.vipPreset" class="text-sm font-bold text-opt-a-deep">這題的答案已事先填好，不用作答，看大家猜得準不準吧！</p>
        <p v-else-if="isVip && q.type === 'C'" class="text-sm font-bold text-opt-a-deep">這題大家要猜你的選擇！</p>

        <div class="mt-auto flex flex-col gap-3.5">
          <button
            v-for="c in (['A', 'B'] as const)" :key="c" type="button"
            class="relative flex flex-col items-start justify-between rounded-[28px] px-5 py-[18px] text-left text-white transition duration-200"
            :class="[
              c === 'A' ? 'bg-opt-a' : 'bg-opt-b',
              q.image || q.imageA || q.imageB ? 'min-h-[112px] gap-2' : 'min-h-[150px]',
              chosen === c ? 'scale-[1.02] outline-4 outline-offset-2 outline-ink' : '',
              locked && chosen !== c ? 'scale-95 opacity-40' : '',
              !locked && phase === 'answering' ? 'active:scale-95' : '',
            ]"
            :disabled="locked || phase !== 'answering' || pub?.paused || (isVip && q.vipPreset)"
            @click="pick(c)"
          >
            <span class="grid size-12 place-items-center rounded-full bg-white font-num text-3xl" :class="c === 'A' ? 'text-opt-a-deep' : 'text-opt-b-deep'">{{ c }}</span>
            <span class="leading-tight font-black" :style="{ fontSize: fitSize(c === 'A' ? q.optionA : q.optionB, [[10, 28], [20, 22], [34, 18]], 16) }">{{ c === 'A' ? q.optionA : q.optionB }}</span>
            <img v-if="c === 'A' ? q.imageA : q.imageB" :src="(c === 'A' ? q.imageA : q.imageB)!" class="mt-2 max-h-24 rounded-xl" alt="">
            <span v-if="chosen === c" class="animate-pop absolute top-4 right-4 grid size-10 place-items-center rounded-full bg-ink text-cream">
              <Icon name="check" :size="24" :stroke="3" />
            </span>
          </button>
        </div>
        <p v-if="locked" class="animate-rise flex items-center justify-center gap-1.5 text-center font-bold text-ink">
          <Icon name="lock" :size="18" />已鎖定{{ isVip ? '（選擇不會顯示在畫面上）' : '' }}
        </p>
        <p v-else-if="phase === 'answering'" class="text-center text-sm text-ink-3">按下就鎖定，不能更改</p>
        <p v-if="phase === 'judging'" class="text-center text-ink-2">等待結果…</p>
      </section>

      <!-- 公布：得分 -->
      <section v-else-if="showScored && res && q" class="flex flex-1 flex-col gap-5">
        <div class="flex flex-1 flex-col items-center justify-center gap-5 text-center">
          <div class="relative grid size-[180px] place-items-center">
            <span class="absolute inset-0 animate-ring rounded-full border-4 border-cream" />
            <span class="absolute inset-0 animate-ring rounded-full border-4 border-cream [animation-delay:.8s]" />
            <span class="animate-pop grid size-[140px] place-items-center rounded-full bg-cream font-num text-ink" :class="Number.isInteger(me?.gained ?? 1) ? 'text-[64px]' : 'text-[42px]'">+{{ fmtScore(me?.gained ?? 1) }}</span>
          </div>
          <h2 class="text-[56px] leading-none font-black [text-shadow:0_4px_0_var(--color-opt-a-deep)]">得分！</h2>
          <p class="text-[17px]">
            <template v-if="res.outcome === 'tie'">平手！有作答的人都得分</template>
            <template v-else-if="q.type === 'C'">你和 {{ res.vipName }} 想的一樣</template>
            <template v-else-if="q.type === 'B'">你選了{{ q.survive === 'minority' ? '少數' : '多數' }}的那邊</template>
            <template v-else-if="q.speed">答對了，越快分數越高</template>
            <template v-else>答對了</template>
          </p>
        </div>
        <ResultCard :q="q" :res="res" dark />
        <MyScore :score="me?.score ?? 0" :rank="me?.rank ?? null" :total="pub?.playerCount ?? 0" dark />
      </section>

      <!-- 公布：沒得分 -->
      <section v-else-if="showMissed && res && q" class="flex flex-1 flex-col gap-4">
        <div class="flex flex-1 flex-col items-center justify-center gap-3.5 text-center">
          <span class="animate-shake grid size-28 place-items-center rounded-full border-[3px] border-ink-3 bg-ink/8 font-num text-5xl text-ink-3">+0</span>
          <h2 class="text-[44px] leading-none font-black text-ink-2">{{ missedReason }}</h2>
          <p class="text-ink-2">下一題再加油！</p>
        </div>
        <ResultCard :q="q" :res="res" />
        <MyScore :score="me?.score ?? 0" :rank="me?.rank ?? null" :total="pub?.playerCount ?? 0" />
      </section>

      <!-- 公布：指定人物 -->
      <section v-else-if="phase === 'reveal' && res && q" class="flex flex-1 flex-col justify-center gap-5 text-center">
        <h2 class="text-2xl font-black">本題 {{ res.scorerCount }} 人得分</h2>
        <ResultCard :q="q" :res="res" />
      </section>

      <!-- 待命 -->
      <section v-else-if="phase === 'standby'" class="flex flex-1 items-center justify-center text-xl text-ink-2">準備下一題…</section>

      <!-- 結算 -->
      <section v-else-if="phase === 'finished'" class="flex flex-1 flex-col gap-4">
        <div class="flex flex-1 flex-col items-center justify-center gap-3.5 text-center">
          <Icon name="trophy" :size="110" :stroke="1.6" class="text-opt-a-deep" />
          <template v-if="isVip">
            <h2 class="text-[38px] leading-tight font-black text-opt-a-deep">遊戲結束</h2>
            <p class="text-ink-2">謝謝你陪大家玩！</p>
          </template>
          <template v-else-if="isWinner">
            <h2 class="text-[34px] leading-tight font-black text-opt-a-deep">恭喜進入前 {{ prizeCount }} 名！</h2>
            <p class="text-[17px] text-ink-2">你可以獲獎，請留意主持人的領獎說明</p>
          </template>
          <template v-else>
            <h2 class="text-[38px] leading-tight font-black text-opt-a-deep">遊戲結束</h2>
            <p class="text-ink-2">謝謝參與！</p>
          </template>
        </div>
        <div v-if="mySummary" class="grid grid-cols-3 gap-3">
          <div class="flex flex-col gap-1 rounded-[20px] p-4" :class="isWinner ? 'bg-ink text-cream' : 'bg-ink/6'">
            <span class="text-[13px]" :class="isWinner ? 'text-cream' : 'text-ink-3'">名次</span>
            <span class="font-num text-[40px] leading-none">{{ mySummary.rank }}</span>
          </div>
          <div class="flex flex-col gap-1 rounded-[20px] bg-ink/6 p-4">
            <span class="text-[13px] text-ink-3">總分</span>
            <span class="font-num text-[40px] leading-none text-opt-a-deep">{{ fmtScore(mySummary.score) }}</span>
          </div>
          <div class="flex flex-col gap-1 rounded-[20px] bg-ink/6 p-4">
            <span class="text-[13px] text-ink-3">平均作答</span>
            <span class="font-num text-[40px] leading-none text-opt-a-deep">{{ mySummary.avgMs != null ? (mySummary.avgMs / 1000).toFixed(1) : '–' }}<span class="text-base text-ink-3">秒</span></span>
          </div>
          <div v-for="f in myFanRanks" :key="f.vipName" class="col-span-3 flex items-center gap-3 rounded-[20px] border-2 border-opt-b/50 bg-opt-b/10 p-4">
            <Icon name="crown" :size="28" :stroke="2.2" class="text-opt-a-deep" />
            <div>
              <p class="font-black text-opt-a-deep">最懂 {{ f.vipName }} 第 {{ f.rank }} 名</p>
              <p class="text-[13px] text-ink-2">{{ f.questions }} 題中有 {{ f.matches }} 題跟他選得一樣</p>
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer v-if="canReact" class="flex flex-col gap-2.5">
      <span class="text-sm font-bold" :class="showScored ? 'text-cream' : 'text-ink-2'">送表情到投影幕</span>
      <EmojiBar @react="react" />
    </footer>
  </div>
</template>
