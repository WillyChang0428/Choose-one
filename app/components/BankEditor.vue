<script setup lang="ts">
// 題庫表單編輯器：關卡、題目、圖片。存檔時由伺服器驗證。
import type { Bank, Question, QuestionType, Round, Vip } from '~~/shared/types'
import bank2027 from '~~/samples/bank-2027.json'

const props = defineProps<{ bank: Bank; vips: Vip[]; editable: boolean; adminKey: string }>()
const emit = defineEmits<{ save: [bank: Bank]; ensureVips: [vips: { id: string; name: string }[]] }>()

const clone = (b: Bank): Bank => JSON.parse(JSON.stringify(b))
const draft = ref<Bank>(clone(props.bank))
const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(props.bank))
watch(() => props.bank, (b) => {
  if (!dirty.value) draft.value = clone(b)
})
// 存檔成功後伺服器會送回新的題庫；送出時先記下，收到一樣的內容就視為已存檔
const saving = ref(false)
watch(() => props.bank, (b) => {
  if (saving.value && JSON.stringify(b) === JSON.stringify(draft.value)) saving.value = false
})

const rid = () => Math.random().toString(36).slice(2, 10)
const TYPE_LABEL: Record<QuestionType, string> = { A: 'A 標準答案', B: 'B 多數決／少數決', C: 'C 跟指定人物一樣' }

// ---- 關卡 ----
function addRound() {
  draft.value.rounds.push({ id: `r${rid()}`, title: `第 ${draft.value.rounds.length + 1} 關`, description: '' })
}
function moveRound(i: number, d: number) {
  const r = draft.value.rounds
  const j = i + d
  if (j < 0 || j >= r.length) return
  ;[r[i], r[j]] = [r[j]!, r[i]!]
}
const roundUsed = (r: Round) => draft.value.questions.some((q) => q.roundId === r.id)
function removeRound(i: number) {
  const r = draft.value.rounds[i]!
  if (roundUsed(r)) return
  draft.value.rounds.splice(i, 1)
}

// ---- 題目 ----
function addQuestion() {
  const last = draft.value.questions.at(-1)
  draft.value.questions.push({
    id: `q${rid()}`, roundId: last?.roundId ?? draft.value.rounds.at(-1)?.id ?? '',
    text: '', optionA: '', optionB: '', type: 'B', survive: 'majority', seconds: 15,
    image: null, imageA: null, imageB: null,
  })
  nextTick(() => document.getElementById(`q-${draft.value.questions.at(-1)!.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
}
function moveQuestion(i: number, d: number) {
  const qs = draft.value.questions
  const j = i + d
  if (j < 0 || j >= qs.length) return
  ;[qs[i], qs[j]] = [qs[j]!, qs[i]!]
}
function duplicate(i: number) {
  const q = draft.value.questions[i]!
  draft.value.questions.splice(i + 1, 0, { ...JSON.parse(JSON.stringify(q)), id: `q${rid()}` })
}
function removeQuestion(i: number) {
  const q = draft.value.questions[i]!
  if (confirm(`刪除第 ${i + 1} 題「${q.text || '（未填題目）'}」？`)) draft.value.questions.splice(i, 1)
}
function setType(q: Question, t: QuestionType) {
  q.type = t
  if (t === 'A' && !q.correct) q.correct = 'A'
  if (t === 'B' && !q.survive) q.survive = 'majority'
  if (t === 'C' && !q.vipId) q.vipId = props.vips[0]?.id
}

// ---- 檢查（存檔前先在畫面上提示，伺服器還會再驗證一次） ----
function problems(q: Question): string[] {
  const p: string[] = []
  if (!q.text.trim()) p.push('缺少題目')
  if (!q.optionA.trim() || !q.optionB.trim()) p.push('缺少選項文字')
  if (q.type === 'C' && !props.vips.some((v) => v.id === q.vipId)) p.push('請選指定人物')
  if (!draft.value.rounds.some((r) => r.id === q.roundId)) p.push('請選關卡')
  if (!(q.seconds >= 5 && q.seconds <= 60)) p.push('秒數需介於 5～60')
  return p
}
const problemCount = computed(() => draft.value.questions.filter((q) => problems(q).length).length + draft.value.rounds.filter((r) => !r.title.trim()).length)

function save() {
  if (problemCount.value) {
    alert('還有題目沒填完整，請先修正標示紅字的地方')
    return
  }
  saving.value = true
  emit('save', clone(draft.value))
  // 伺服器拒絕時（例如格式錯誤）不會送回新題庫，幾秒後恢復按鈕
  setTimeout(() => (saving.value = false), 4000)
}
function revert() {
  if (confirm('放棄所有未儲存的修改？')) draft.value = clone(props.bank)
}

// ---- 匯出／匯入 ----
const busy = ref('')
async function doExport() {
  busy.value = '匯出中…'
  try {
    const data = await exportBank(draft.value)
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `殘酷二選一-題庫-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  } catch (e) {
    alert(`匯出失敗：${e instanceof Error ? e.message : e}`)
  } finally {
    busy.value = ''
  }
}
async function doImport(ev: Event) {
  const file = (ev.target as HTMLInputElement).files?.[0]
  ;(ev.target as HTMLInputElement).value = ''
  if (!file) return
  if (!confirm('匯入會取代目前畫面上的題庫（還沒儲存，可以再按「放棄修改」）。繼續？')) return
  busy.value = '匯入中…'
  try {
    draft.value = await importBank(JSON.parse(await file.text()), props.adminKey)
  } catch (e) {
    alert(`匯入失敗：${e instanceof Error ? e.message : e}`)
  } finally {
    busy.value = ''
  }
}

// ---- 尾牙題庫 ----
function loadOfficial() {
  const n = bank2027.questions.length
  if (!confirm(`載入尾牙題庫（${bank2027.rounds.length} 關、${n} 題）？會取代目前畫面上的題庫，按「儲存題庫」後才會生效。`)) return
  const b = clone({ rounds: bank2027.rounds, questions: bank2027.questions } as Bank)
  // 對應指定人物：先找相同 id，再找相同名字；都沒有就自動新增
  const map: Record<string, string> = {}
  const missing: { id: string; name: string }[] = []
  for (const need of bank2027.vips as { id: string; name: string }[]) {
    const found = props.vips.find((v) => v.id === need.id)
      ?? props.vips.find((v) => v.name.trim().toLowerCase() === need.name.toLowerCase())
    map[need.id] = found?.id ?? need.id
    if (!found) missing.push(need)
  }
  for (const q of b.questions) if (q.type === 'C' && q.vipId) q.vipId = map[q.vipId] ?? q.vipId
  if (missing.length) emit('ensureVips', missing)
  draft.value = b
}

// ---- 進階：直接編輯 JSON ----
const showJson = ref(false)
const jsonText = ref('')
const jsonError = ref('')
watch(showJson, (v) => {
  if (v) jsonText.value = JSON.stringify(draft.value, null, 2)
})
function applyJson() {
  try {
    const b = JSON.parse(jsonText.value)
    if (!Array.isArray(b.rounds) || !Array.isArray(b.questions)) throw new Error('需要 rounds 與 questions')
    draft.value = b
    jsonError.value = ''
    showJson.value = false
  } catch (e) {
    jsonError.value = `JSON 格式錯誤：${e instanceof Error ? e.message : e}`
  }
}
</script>

<template>
  <div class="space-y-5">
    <!-- 工具列 -->
    <div class="sticky top-0 z-10 -mx-4 -mt-4 flex flex-wrap items-center gap-2 rounded-t-2xl bg-card/95 px-4 py-3 backdrop-blur">
      <button class="btn-primary" :disabled="!dirty || !editable || saving" @click="save">{{ saving ? '儲存中…' : '儲存題庫' }}</button>
      <button class="btn" :disabled="!dirty" @click="revert">放棄修改</button>
      <span v-if="dirty" class="font-bold text-opt-a-deep">有未儲存的修改</span>
      <span v-if="problemCount" class="text-opt-a-deep">{{ problemCount }} 處需要修正</span>
      <span class="ml-auto flex gap-2">
        <button class="btn" :disabled="!!busy" @click="doExport">{{ busy === '匯出中…' ? busy : '匯出（含圖片）' }}</button>
        <label class="btn cursor-pointer">{{ busy === '匯入中…' ? busy : '匯入' }}<input type="file" accept="application/json" class="hidden" @change="doImport"></label>
        <button class="btn" @click="loadOfficial">載入尾牙題庫</button>
      </span>
    </div>
    <p v-if="!editable" class="rounded-xl bg-opt-a/15 p-3 text-opt-a-deep">遊戲進行中，可以先編輯，但要等回到大廳或結算時才能儲存。</p>

    <!-- 關卡 -->
    <section class="space-y-2">
      <h3 class="text-base font-black">關卡（{{ draft.rounds.length }}）</h3>
      <p class="text-ink-3">進入新關卡時，投影幕會播放轉場並顯示關卡名稱與說明。</p>
      <div v-for="(r, i) in draft.rounds" :key="r.id" class="flex flex-wrap items-center gap-2 rounded-xl bg-ink/5 p-2">
        <span class="w-14 font-bold text-ink-3">第 {{ i + 1 }} 關</span>
        <input v-model="r.title" class="field w-48" :class="{ '!border-opt-a-deep': !r.title.trim() }" placeholder="關卡名稱" :aria-label="`第 ${i + 1} 關名稱`">
        <input v-model="r.description" class="field min-w-0 flex-1" placeholder="規則說明，例如：選人數多的那邊才能得分！" :aria-label="`第 ${i + 1} 關說明`">
        <label class="flex items-center gap-1 text-sm" title="答對得 1～2 分，答越快分數越高"><input v-model="r.speed" type="checkbox">搶快計分</label>
        <button class="btn-sm" :disabled="i === 0" aria-label="上移" @click="moveRound(i, -1)">↑</button>
        <button class="btn-sm" :disabled="i === draft.rounds.length - 1" aria-label="下移" @click="moveRound(i, 1)">↓</button>
        <button class="btn-sm !text-opt-a-deep" :disabled="roundUsed(r)" :title="roundUsed(r) ? '還有題目屬於這一關' : ''" @click="removeRound(i)">刪除</button>
      </div>
      <button class="btn" @click="addRound">＋ 新增關卡</button>
    </section>

    <!-- 題目 -->
    <section class="space-y-3">
      <h3 class="text-base font-black">題目（{{ draft.questions.length }}）</h3>
      <p class="text-ink-3">依照順序出題；同一關的題目請排在一起。圖片會先在瀏覽器壓縮再上傳。</p>

      <article
        v-for="(q, i) in draft.questions" :id="`q-${q.id}`" :key="q.id"
        class="space-y-3 rounded-2xl border-2 bg-white/40 p-4" :class="problems(q).length ? 'border-opt-a/60' : 'border-ink/10'"
      >
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-num text-2xl text-opt-a-deep">{{ String(i + 1).padStart(2, '0') }}</span>
          <select v-model="q.roundId" class="field" :aria-label="`第 ${i + 1} 題關卡`">
            <option v-for="r in draft.rounds" :key="r.id" :value="r.id">{{ r.title || '（未命名關卡）' }}</option>
          </select>
          <select :value="q.type" class="field" :aria-label="`第 ${i + 1} 題類型`" @change="setType(q, ($event.target as HTMLSelectElement).value as QuestionType)">
            <option v-for="t in (['A', 'B', 'C'] as const)" :key="t" :value="t">{{ TYPE_LABEL[t] }}</option>
          </select>
          <label class="flex items-center gap-1">
            <input v-model.number="q.seconds" type="number" min="5" max="60" class="field w-16">秒
          </label>
          <span class="ml-auto flex gap-1">
            <button class="btn-sm" :disabled="i === 0" aria-label="上移" @click="moveQuestion(i, -1)">↑</button>
            <button class="btn-sm" :disabled="i === draft.questions.length - 1" aria-label="下移" @click="moveQuestion(i, 1)">↓</button>
            <button class="btn-sm" @click="duplicate(i)">複製</button>
            <button class="btn-sm !text-opt-a-deep" @click="removeQuestion(i)">刪除</button>
          </span>
        </div>

        <div class="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
          <textarea v-model="q.text" rows="2" class="field w-full resize-y text-base" placeholder="題目，例如：尾牙抽獎，你比較想要？" :aria-label="`第 ${i + 1} 題題目`" />
          <ImageField v-model="q.image" :admin-key="adminKey" label="題目圖片（選填）" />
        </div>

        <div class="grid gap-3 md:grid-cols-2">
          <div v-for="c in (['A', 'B'] as const)" :key="c" class="space-y-2 rounded-xl p-3" :class="c === 'A' ? 'bg-opt-a/15' : 'bg-opt-b/20'">
            <div class="flex items-center gap-2">
              <span class="grid size-8 shrink-0 place-items-center rounded-full font-num text-lg text-white" :class="c === 'A' ? 'bg-opt-a' : 'bg-opt-b'">{{ c }}</span>
              <input
                v-if="c === 'A'" v-model="q.optionA" class="field min-w-0 flex-1" placeholder="選項 A" :aria-label="`第 ${i + 1} 題選項 A`"
              >
              <input
                v-else v-model="q.optionB" class="field min-w-0 flex-1" placeholder="選項 B" :aria-label="`第 ${i + 1} 題選項 B`"
              >
            </div>
            <ImageField v-if="c === 'A'" v-model="q.imageA" :admin-key="adminKey" label="選項圖片（選填）" size="sm" :max-side="800" />
            <ImageField v-else v-model="q.imageB" :admin-key="adminKey" label="選項圖片（選填）" size="sm" :max-side="800" />
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-3 rounded-xl bg-ink/5 px-3 py-2">
          <template v-if="q.type === 'A'">
            <span class="font-bold">正確答案</span>
            <label v-for="c in (['A', 'B'] as const)" :key="c" class="flex items-center gap-1"><input v-model="q.correct" type="radio" :value="c" :name="`correct-${q.id}`">{{ c }}</label>
          </template>
          <template v-else-if="q.type === 'B'">
            <span class="font-bold">存活規則</span>
            <label class="flex items-center gap-1"><input v-model="q.survive" type="radio" value="majority" :name="`survive-${q.id}`">選人多的存活</label>
            <label class="flex items-center gap-1"><input v-model="q.survive" type="radio" value="minority" :name="`survive-${q.id}`">選人少的存活</label>
          </template>
          <template v-else>
            <span class="font-bold">以誰的選擇為準</span>
            <select v-model="q.vipId" class="field" :aria-label="`第 ${i + 1} 題指定人物`">
              <option v-for="v in vips" :key="v.id" :value="v.id">{{ v.name }}</option>
            </select>
            <span v-if="!vips.length" class="text-opt-a-deep">請先到「指定人物」分頁新增</span>
            <span class="ml-2 font-bold">他的答案</span>
            <label class="flex items-center gap-1"><input type="radio" :checked="!q.vipPreset" :name="`preset-${q.id}`" @change="q.vipPreset = null">現場作答</label>
            <label v-for="c in (['A', 'B'] as const)" :key="c" class="flex items-center gap-1"><input v-model="q.vipPreset" type="radio" :value="c" :name="`preset-${q.id}`">事先填 {{ c }}</label>
          </template>
          <span v-for="p in problems(q)" :key="p" class="font-bold text-opt-a-deep">・{{ p }}</span>
        </div>
      </article>

      <button class="btn-primary" @click="addQuestion">＋ 新增題目</button>
    </section>

    <!-- 進階 -->
    <details class="rounded-xl bg-ink/5 p-3" :open="showJson" @toggle="showJson = ($event.target as HTMLDetailsElement).open">
      <summary class="cursor-pointer font-bold">進階：直接編輯 JSON</summary>
      <textarea v-model="jsonText" spellcheck="false" class="mt-2 h-80 w-full rounded-xl border border-ink/20 bg-white/60 p-3 font-mono text-xs" />
      <p v-if="jsonError" class="text-opt-a-deep">{{ jsonError }}</p>
      <button class="btn mt-2" @click="applyJson">套用到上方表單</button>
    </details>
  </div>
</template>

<style scoped>
@reference "~/assets/css/main.css";
.field { @apply rounded-lg border border-ink/20 bg-white/70 px-2.5 py-1.5 outline-none focus:border-opt-a-deep; }
.btn { @apply rounded-xl border border-ink/20 bg-white/50 px-4 py-2 transition active:scale-95 disabled:opacity-40; }
.btn-primary { @apply rounded-xl bg-opt-a px-4 py-2 font-bold text-white transition active:scale-95 disabled:opacity-40; }
.btn-sm { @apply rounded-lg border border-ink/15 bg-white/60 px-2 py-1 text-xs disabled:opacity-40; }
</style>
