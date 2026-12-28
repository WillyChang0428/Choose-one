<script setup lang="ts">
// 主持人控制頁：需要密碼（伺服器的 ADMIN_PASSWORD）。
import type { AdminAction, Bank } from '~~/shared/types'

const PW_KEY = 'choose-one:admin'
const password = ref<string | null>(null)
const pwInput = ref('')
const conn = useGame(() => (password.value ? { role: 'admin', token: password.value } : null))
const { pub, admin, serverNow } = conn
const remaining = useCountdown(conn)
const autoLeft = useAutoLeft(conn)
const paused = computed(() => !!pub.value?.paused)
const canPause = computed(() => !['lobby', 'finished'].includes(phase.value))

onMounted(() => {
  password.value = sessionStorage.getItem(PW_KEY)
  if (password.value) conn.restart()
})
watch(conn.fatal, (f) => {
  if (f?.code === 4003) {
    sessionStorage.removeItem(PW_KEY)
    password.value = null
    loginError.value = f.reason
  }
})
const loginError = ref('')
function login() {
  password.value = pwInput.value
  sessionStorage.setItem(PW_KEY, pwInput.value)
  loginError.value = ''
  conn.restart()
}

function logout() {
  sessionStorage.removeItem(PW_KEY)
  password.value = null
  conn.close()
}

function act(a: AdminAction, confirmText?: string) {
  if (confirmText && !confirm(confirmText)) return
  conn.send({ t: 'admin', ...a })
}

const phase = computed(() => pub.value?.phase ?? 'lobby')
const q = computed(() => admin.value?.currentQuestion ?? null)
const qIndex = computed(() => pub.value?.question?.index ?? (q.value ? admin.value!.bank.questions.findIndex((x) => x.id === q.value!.id) : -1))
const isLast = computed(() => !!admin.value && qIndex.value >= admin.value.bank.questions.length - 1)
const phaseLabel: Record<string, string> = {
  lobby: '大廳', round_intro: '關卡轉場', prepare: '準備中', answering: '作答中', judging: '等待代選',
  reveal: '公布結果', standby: '待命', finished: '結算',
}
const typeLabel = (t: string) => ({ A: 'A 標準答案', B: 'B 多數決／少數決', C: 'C 跟指定人物一樣' })[t] ?? t
const vipName = (id?: string) => admin.value?.vips.find((v) => v.id === id)?.name ?? id

const tab = ref<'players' | 'vips' | 'bank' | 'settings'>('players')
const origin = ref('')
onMounted(() => (origin.value = location.origin))

// ---- 指定人物 ----
const vipDraft = ref<{ id?: string; name: string; photo?: string | null }[]>([])
const vipDirty = ref(false)
watch(() => admin.value?.vips, (v) => {
  if (!vipDirty.value && v) vipDraft.value = v.map((x) => ({ id: x.id, name: x.name, photo: x.photo ?? null }))
}, { immediate: true })
function saveVips() {
  act({ action: 'saveVips', vips: vipDraft.value })
  vipDirty.value = false
}
const vipOnline = (id: string) => admin.value?.online.vips.includes(id)
const vipToken = (id: string) => admin.value?.vips.find((v) => v.id === id)?.token

// ---- 題庫 ----
const canEditBank = computed(() => phase.value === 'lobby' || phase.value === 'finished')
function saveBank(bank: Bank) {
  act({ action: 'saveBank', bank })
}
/** 載入題庫時，自動新增題庫需要的指定人物（例如 James） */
function ensureVips(list: { id: string; name: string }[]) {
  const current = (admin.value?.vips ?? []).map((v) => ({ id: v.id, name: v.name, photo: v.photo ?? null }))
  act({ action: 'saveVips', vips: [...current, ...list.map((v) => ({ ...v, photo: null }))] })
}

// ---- 設定 ----
const targetMin = ref(10)
const targetMax = ref(20)
watch(() => pub.value?.settings, (st) => {
  if (st) {
    targetMin.value = st.targetMin
    targetMax.value = st.targetMax
  }
}, { immediate: true })

const players = computed(() => admin.value?.players ?? [])
</script>

<template>
  <div v-if="!password" class="grid min-h-dvh place-items-center bg-cream px-6">
    <form class="flex w-full max-w-xs flex-col gap-3" @submit.prevent="login">
      <h1 class="text-center text-2xl font-black text-opt-a-deep">主持人登入</h1>
      <input v-model="pwInput" type="password" placeholder="密碼" class="rounded-xl border border-ink/20 bg-ink/6 px-4 py-3 outline-none focus:border-opt-a-deep">
      <button class="rounded-xl bg-opt-a py-3 font-bold text-white">登入</button>
      <p v-if="loginError" class="text-center text-opt-a-deep">{{ loginError }}</p>
    </form>
  </div>

  <div v-else-if="!pub || !admin" class="grid min-h-dvh place-items-center bg-cream text-ink-3">連線中…</div>

  <div v-else class="mx-auto min-h-dvh max-w-5xl space-y-4 bg-cream p-4 text-sm text-ink">
    <ConnectionToast :conn="conn" />

    <!-- 狀態列 -->
    <header class="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl bg-card p-4">
      <h1 class="text-lg font-black text-opt-a-deep">殘酷二選一・控制台</h1>
      <span>階段：<b class="text-opt-a-deep">{{ phaseLabel[phase] }}</b></span>
      <span>存活：<b>{{ pub.aliveCount }}</b> / {{ pub.playerCount }}</span>
      <span>在線：玩家 {{ admin.online.players }}・投影幕 {{ admin.online.screens }}</span>
      <span v-if="phase === 'answering'">倒數 <b class="text-opt-a-deep">{{ remaining }}</b> 秒・已作答 {{ pub.answeredCount }}</span>
      <a :href="`${origin}/screen`" target="_blank" class="ml-auto text-opt-a-deep underline">開啟投影幕</a>
    </header>

    <!-- 控制按鈕 -->
    <section class="space-y-3 rounded-2xl bg-card p-4">
      <div v-if="canPause" class="flex flex-wrap items-center gap-3 rounded-xl p-3" :class="paused ? 'bg-ink text-cream' : 'bg-ink/6'">
        <button
          type="button" class="flex items-center gap-2 rounded-xl px-5 py-3 text-base font-black transition active:scale-95"
          :class="paused ? 'bg-cream text-ink' : 'bg-ink text-cream'"
          @click="act({ action: paused ? 'resume' : 'pause' })"
        >
          <template v-if="paused"><span aria-hidden="true" class="size-0 border-y-[8px] border-l-[13px] border-y-transparent border-l-ink" />繼續</template>
          <template v-else><span aria-hidden="true" class="flex gap-1"><span class="h-4 w-1.5 rounded-sm bg-cream" /><span class="h-4 w-1.5 rounded-sm bg-cream" /></span>暫停</template>
        </button>
        <span v-if="paused" class="font-bold">已暫停：倒數與自動進行都停住了，玩家也不能作答</span>
        <span v-else-if="autoLeft !== null">自動進行：<b class="text-opt-a-deep">{{ autoLeft }}</b> 秒後{{ phase === 'round_intro' ? '開始出題' : isLast ? '進入結算' : '進入下一題' }}</span>
        <span v-else-if="phase === 'judging'" class="text-opt-a-deep">等待代選，選完會自動繼續</span>
        <span v-else-if="!pub.settings.autoAdvance" class="text-ink-3">自動進行已關閉，請手動按下一題</span>
      </div>
      <div class="flex flex-wrap gap-2">
        <button v-if="phase === 'lobby'" class="btn-primary" @click="act({ action: 'start' })">開始遊戲（{{ pub.playerCount }} 人）</button>
        <button v-if="phase === 'round_intro'" class="btn-primary" @click="act({ action: 'beginRound' })">開始本關</button>
        <span v-if="phase === 'round_intro'" class="self-center text-ink-2">玩家正在看「{{ pub.round?.title }}」的關卡說明，按「開始本關」才會出題</span>
        <button v-if="phase === 'reveal' || phase === 'standby'" class="btn-primary" @click="act({ action: 'next' })">
          {{ isLast ? '進入結算' : '下一題' }}
        </button>
        <template v-if="phase === 'judging'">
          <span class="self-center font-bold text-opt-a-deep">{{ vipName(q?.vipId) }} 沒有作答，請代選：</span>
          <button class="btn-primary !bg-opt-a !text-white" @click="act({ action: 'pickVip', choice: 'A' })">A・{{ q?.optionA }}</button>
          <button class="btn-primary !bg-opt-b !text-white" @click="act({ action: 'pickVip', choice: 'B' })">B・{{ q?.optionB }}</button>
        </template>
      </div>
      <div class="flex flex-wrap gap-2">
        <button v-if="['prepare', 'answering', 'judging', 'round_intro'].includes(phase)" class="btn" @click="act({ action: 'skip' }, '跳過本題？本題不計結果。')">跳過本題</button>
        <button v-if="['reveal', 'judging', 'prepare', 'answering', 'round_intro'].includes(phase)" class="btn" @click="act({ action: 'undo' }, '撤銷本題？本題被淘汰的人會復活，下一題會重出這一題。')">撤銷本題</button>
        <button v-if="phase !== 'lobby' && phase !== 'finished'" class="btn" @click="act({ action: 'end' }, '結束遊戲並進入結算？')">結束遊戲</button>
        <button class="btn !border-opt-a-deep/60 !text-opt-a-deep" @click="act({ action: 'reset' }, '重置遊戲？所有玩家與作答紀錄都會清空（題庫保留）。')">重置遊戲</button>
      </div>
      <!-- 投影幕音效（只有投影幕會出聲） -->
      <div class="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-ink/10 pt-3">
        <span class="flex items-center gap-1.5 font-bold"><Icon :name="pub.settings.volume > 0 ? 'volume' : 'mute'" :size="18" />投影幕音量</span>
        <input
          type="range" min="0" max="100" step="5" :value="pub.settings.volume" aria-label="投影幕音量" class="w-40 accent-[var(--color-opt-a)]"
          @change="act({ action: 'settings', settings: { volume: Number(($event.target as HTMLInputElement).value) } })"
        >
        <span class="w-10 tabular-nums">{{ pub.settings.volume }}</span>
        <label class="flex items-center gap-1.5"><input type="checkbox" :checked="pub.settings.bgm" @change="act({ action: 'settings', settings: { bgm: ($event.target as HTMLInputElement).checked } })">背景音樂</label>
        <label class="flex items-center gap-1.5"><input type="checkbox" :checked="pub.settings.sfx" @change="act({ action: 'settings', settings: { sfx: ($event.target as HTMLInputElement).checked } })">音效</label>
        <span class="text-xs text-ink-3">投影幕要先被點一下才會出聲</span>
      </div>
      <p v-if="pub.targetReached" class="rounded-xl bg-opt-a/15 p-3 font-bold text-opt-a-deep">存活 {{ pub.aliveCount }} 人，已在目標範圍（{{ pub.settings.targetMin }}～{{ pub.settings.targetMax }}）內，可以結束遊戲進入實體活動。</p>
    </section>

    <!-- 目前題目（只有主持人看得到答案） -->
    <section v-if="q && phase !== 'lobby' && phase !== 'finished'" class="rounded-2xl bg-card p-4">
      <p class="text-ink-3">第 {{ qIndex + 1 }} / {{ admin.bank.questions.length }} 題・{{ typeLabel(q.type) }}</p>
      <p class="mt-1 text-lg font-bold">{{ q.text }}</p>
      <p class="mt-1">A：{{ q.optionA }}　B：{{ q.optionB }}</p>
      <p class="mt-2 text-opt-a-deep">
        <template v-if="q.type === 'A'">正確答案：{{ q.correct }}</template>
        <template v-else-if="q.type === 'B'">{{ q.survive === 'minority' ? '少數存活' : '多數存活' }}</template>
        <template v-else>以 {{ vipName(q.vipId) }} 為準・{{ admin.vipAnswer ? `已作答：${admin.vipAnswer}` : '尚未作答' }}</template>
      </p>
      <p v-if="pub.result" class="mt-2 text-ink-2">
        結果：A {{ pub.result.counts.A }}・B {{ pub.result.counts.B }}・未答 {{ pub.result.counts.none }}・淘汰 {{ pub.result.eliminated.length }} 人
        <span v-if="pub.result.outcome === 'void'" class="text-opt-a-deep">（作廢）</span>
        <span v-if="pub.result.outcome === 'tie'" class="text-opt-a-deep">（平手）</span>
      </p>
    </section>

    <!-- 分頁 -->
    <nav class="flex gap-1">
      <button v-for="[k, label] in ([['players', `玩家（${players.length}）`], ['vips', '指定人物'], ['bank', '題庫'], ['settings', '設定']] as const)" :key="k"
        class="rounded-t-xl px-4 py-2" :class="tab === k ? 'bg-card font-bold text-opt-a-deep' : 'text-ink-3'" @click="tab = k">{{ label }}</button>
    </nav>

    <section class="-mt-4 rounded-2xl rounded-tl-none bg-card p-4">
      <!-- 玩家 -->
      <div v-if="tab === 'players'" class="divide-y divide-ink/10">
        <p v-if="!players.length" class="text-ink-3">還沒有玩家加入</p>
        <div v-for="p in players" :key="p.id" class="flex items-center gap-3 py-2">
          <span class="size-2 rounded-full" :class="p.online ? 'bg-opt-a' : 'bg-ink/20'" :title="p.online ? '在線' : '離線'" />
          <span class="flex-1 truncate" :class="p.status === 'out' ? 'text-ink-3 line-through' : ''">{{ p.name }}</span>
          <span v-if="p.muted" class="text-xs text-opt-a-deep">已禁言</span>
          <span v-if="p.eliminatedAt !== null" class="text-xs text-ink-3">第 {{ p.eliminatedAt + 1 }} 題淘汰</span>
          <button class="btn-sm" @click="act({ action: 'setStatus', playerId: p.id, status: p.status === 'alive' ? 'out' : 'alive' }, p.status === 'alive' ? `淘汰 ${p.name}？` : `復活 ${p.name}？`)">{{ p.status === 'alive' ? '淘汰' : '復活' }}</button>
          <button class="btn-sm" @click="act({ action: 'mute', playerId: p.id, muted: !p.muted })">{{ p.muted ? '解除禁言' : '禁言' }}</button>
          <button class="btn-sm !text-opt-a-deep" @click="act({ action: 'kick', playerId: p.id }, `把 ${p.name} 移出遊戲？`)">移出</button>
        </div>
      </div>

      <!-- 指定人物 -->
      <div v-else-if="tab === 'vips'" class="space-y-4">
        <p class="text-ink-3">指定人物用專屬 QR Code 登入，不會被淘汰。C 類題目以他的選擇為準。</p>
        <div v-for="(v, i) in vipDraft" :key="v.id ?? i" class="flex flex-wrap items-start gap-4 rounded-xl bg-ink/6 p-3">
          <div class="flex-1 space-y-2">
            <input v-model="v.name" class="w-full rounded-lg border border-ink/20 bg-transparent px-3 py-2" placeholder="顯示名稱" @input="vipDirty = true">
            <ImageField v-model="v.photo" :admin-key="password ?? ''" label="照片（C 類公布時顯示在投影幕）" :max-side="600" size="sm" @update:model-value="vipDirty = true" />
            <p v-if="v.id" class="text-xs">
              <span :class="vipOnline(v.id) ? 'text-opt-a-deep font-bold' : 'text-ink-3'">● {{ vipOnline(v.id) ? '在線' : '離線' }}</span>
            </p>
            <p v-if="v.id && vipToken(v.id)" class="break-all text-xs text-ink-3">{{ origin }}/vip/{{ vipToken(v.id) }}</p>
            <div class="flex gap-2">
              <button v-if="v.id" class="btn-sm" @click="act({ action: 'regenVipToken', vipId: v.id }, '重新產生後，舊的 QR Code 會失效。確定？')">重新產生 QR Code</button>
              <button class="btn-sm !text-opt-a-deep" @click="vipDraft.splice(i, 1); vipDirty = true">刪除</button>
            </div>
          </div>
          <QrCode v-if="v.id && vipToken(v.id)" :value="`${origin}/vip/${vipToken(v.id)}`" :size="140" />
        </div>
        <div class="flex gap-2">
          <button class="btn" @click="vipDraft.push({ name: '', photo: null }); vipDirty = true">＋ 新增指定人物</button>
          <button class="btn-primary" :disabled="!vipDirty" @click="saveVips">儲存</button>
        </div>
      </div>

      <!-- 題庫 -->
      <BankEditor v-else-if="tab === 'bank'" :bank="admin.bank" :vips="admin.vips" :editable="canEditBank" :admin-key="password ?? ''" @save="saveBank" @ensure-vips="ensureVips" />

      <!-- 設定 -->
      <div v-else class="space-y-4">
        <div class="flex flex-wrap items-end gap-3">
          <label class="flex flex-col gap-1">目標存活人數（下限）<input v-model.number="targetMin" type="number" min="0" class="w-28 rounded-lg border border-ink/20 bg-transparent px-3 py-2"></label>
          <label class="flex flex-col gap-1">（上限）<input v-model.number="targetMax" type="number" min="0" class="w-28 rounded-lg border border-ink/20 bg-transparent px-3 py-2"></label>
          <button class="btn-primary" @click="act({ action: 'settings', settings: { targetMin, targetMax } })">儲存</button>
        </div>
        <p class="text-ink-3">存活人數降到上限以下時，投影幕和控制台會提示可以進入實體活動。</p>
        <div class="space-y-2 rounded-xl bg-ink/5 p-3">
          <label class="flex items-center gap-2 font-bold">
            <input type="checkbox" :checked="pub.settings.autoAdvance" @change="act({ action: 'settings', settings: { autoAdvance: ($event.target as HTMLInputElement).checked } })">
            自動進行（公布結果後自動下一題、關卡轉場後自動出題）
          </label>
          <div class="flex flex-wrap items-center gap-3">
            <label class="flex items-center gap-1.5">公布結果停留
              <input type="number" min="3" max="60" :value="pub.settings.revealSeconds" class="w-16 rounded-lg border border-ink/20 bg-white/60 px-2 py-1" @change="act({ action: 'settings', settings: { revealSeconds: Number(($event.target as HTMLInputElement).value) } })">秒
            </label>
            <label class="flex items-center gap-1.5">關卡轉場停留
              <input type="number" min="3" max="60" :value="pub.settings.introSeconds" class="w-16 rounded-lg border border-ink/20 bg-white/60 px-2 py-1" @change="act({ action: 'settings', settings: { introSeconds: Number(($event.target as HTMLInputElement).value) } })">秒
            </label>
          </div>
          <p class="text-xs text-ink-3">隨時可以在控制台上方按「暫停」。手動按「下一題」或「開始本關」會立刻進行並解除暫停。</p>
        </div>
        <label class="flex items-center gap-2">
          <input type="checkbox" :checked="pub.settings.reactions" @change="act({ action: 'settings', settings: { reactions: ($event.target as HTMLInputElement).checked } })">
          開放表情（被淘汰的玩家與指定人物可以送到投影幕）
        </label>
        <button class="btn" @click="logout">登出</button>
      </div>
    </section>
    <p class="text-center text-xs text-ink-3">伺服器時間 {{ new Date(serverNow).toLocaleTimeString() }}</p>
  </div>
</template>

<style scoped>
@reference "~/assets/css/main.css";
.btn { @apply rounded-xl border border-ink/20 px-4 py-2 transition active:scale-95; }
.btn-primary { @apply rounded-xl bg-opt-a px-4 py-2 font-bold text-white transition active:scale-95 disabled:opacity-40; }
.btn-sm { @apply rounded-lg border border-ink/15 px-2 py-1 text-xs; }
</style>
