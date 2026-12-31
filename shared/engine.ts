// 遊戲規則引擎：純函式，不碰網路或儲存。Durable Object 負責呼叫並保存結果。
// 所有函式都直接修改傳入的 state，回傳值用來告訴呼叫者發生了什麼事。

import type {
  AnswerRec, Bank, Choice, GameState, Player, Question, QResult, RankEntry, Settings, Summary, Vip,
} from './types'

export const PREPARE_MS = 3000
/** 截止後仍接受作答的寬限時間（抵銷網路延遲） */
export const GRACE_MS = 600
export const NAME_MAX = 12

export const DEFAULT_SETTINGS: Settings = {
  prizeCount: 20, reactions: true, volume: 70, bgm: true, sfx: true,
  autoAdvance: true, revealSeconds: 8, introSeconds: 6,
}

export function randomId(len = 10): string {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789'
  const bytes = new Uint8Array(len)
  crypto.getRandomValues(bytes)
  let s = ''
  for (const b of bytes) s += chars[b % chars.length]
  return s
}

export function createState(bank: Bank, vips: Record<string, Vip>, settings: Settings = DEFAULT_SETTINGS): GameState {
  return {
    phase: 'lobby',
    qIndex: -1,
    phaseEndsAt: null,
    answeringStartedAt: null,
    autoAt: null,
    paused: false,
    pausedAt: null,
    pausedRemaining: null,
    pausedAuto: null,
    lastRoundId: null,
    players: {},
    answers: {},
    vipAnswers: {},
    results: {},
    settings: { ...settings },
    bank,
    vips,
  }
}

/** 清空玩家與作答紀錄，保留題庫、指定人物與設定 */
export function resetGame(s: GameState): void {
  Object.assign(s, createState(s.bank, s.vips, s.settings))
}

export function currentQuestion(s: GameState): Question | null {
  return s.bank.questions[s.qIndex] ?? null
}

export function allPlayers(s: GameState): Player[] {
  return Object.values(s.players)
}

const normName = (n: string) => n.trim().toLowerCase()

// ---------- 加入 ----------

export type JoinResult = { ok: true; player: Player } | { ok: false; error: string }

export function join(s: GameState, rawName: string, now: number): JoinResult {
  const name = (rawName ?? '').trim().replace(/\s+/g, ' ')
  if (!name) return { ok: false, error: '請輸入暱稱' }
  if ([...name].length > NAME_MAX) return { ok: false, error: `暱稱最多 ${NAME_MAX} 個字` }
  if (s.phase !== 'lobby') return { ok: false, error: '遊戲已經開始，無法加入' }
  const n = normName(name)
  if (Object.values(s.vips).some((v) => normName(v.name) === n)) return { ok: false, error: '這個名字保留給特別來賓' }
  if (Object.values(s.players).some((p) => normName(p.name) === n)) return { ok: false, error: '這個暱稱已經有人用了' }
  const player: Player = {
    id: randomId(8), name, token: randomId(24), muted: false, joinedAt: now,
  }
  s.players[player.id] = player
  return { ok: true, player }
}

// ---------- 流程 ----------

export type StepResult = { ok: true } | { ok: false; error: string }
const fail = (error: string): StepResult => ({ ok: false, error })
const OK: StepResult = { ok: true }

/** 大廳 → 第一題；公布／待命 → 下一題；最後一題之後 → 結算 */
export function advance(s: GameState, now: number): StepResult {
  if (!['lobby', 'reveal', 'standby'].includes(s.phase)) return fail('目前無法進入下一題')
  if (s.phase === 'lobby' && Object.keys(s.players).length === 0) return fail('還沒有玩家加入')
  clearPauseAndAuto(s)
  const next = s.qIndex + 1
  if (next >= s.bank.questions.length) {
    finish(s)
    return OK
  }
  s.qIndex = next
  const q = s.bank.questions[next]!
  if (q.roundId !== s.lastRoundId && s.bank.rounds.some((r) => r.id === q.roundId)) {
    s.phase = 'round_intro'
    s.phaseEndsAt = null
    scheduleAuto(s, now, s.settings.introSeconds)
    return OK
  }
  startPrepare(s, now)
  return OK
}

export function beginRound(s: GameState, now: number): StepResult {
  if (s.phase !== 'round_intro') return fail('目前不在關卡轉場')
  clearPauseAndAuto(s)
  startPrepare(s, now)
  return OK
}

// ---------- 自動進行與暫停 ----------

function scheduleAuto(s: GameState, now: number, seconds: number): void {
  s.autoAt = s.settings.autoAdvance && !s.paused ? now + seconds * 1000 : null
}

/** 主持人手動操作時，取消暫停與排定的自動進行 */
function clearPauseAndAuto(s: GameState): void {
  s.autoAt = null
  s.paused = false
  s.pausedAt = null
  s.pausedRemaining = null
  s.pausedAuto = null
}

/** 自動進行設定變更時，重新排定 */
export function rescheduleAuto(s: GameState, now: number): void {
  if (s.paused) return
  if (!s.settings.autoAdvance) s.autoAt = null
  else if (s.autoAt === null && s.phase === 'reveal') scheduleAuto(s, now, s.settings.revealSeconds)
  else if (s.autoAt === null && s.phase === 'round_intro') scheduleAuto(s, now, s.settings.introSeconds)
}

export function pause(s: GameState, now: number): StepResult {
  if (s.paused) return fail('已經暫停了')
  if (s.phase === 'lobby' || s.phase === 'finished') return fail('目前不需要暫停')
  s.paused = true
  s.pausedAt = now
  if ((s.phase === 'prepare' || s.phase === 'answering') && s.phaseEndsAt !== null) {
    s.pausedRemaining = Math.max(0, s.phaseEndsAt - now)
    s.phaseEndsAt = null
  }
  if (s.autoAt !== null) {
    s.pausedAuto = Math.max(0, s.autoAt - now)
    s.autoAt = null
  }
  return OK
}

export function resume(s: GameState, now: number): StepResult {
  if (!s.paused) return fail('目前沒有暫停')
  if (s.pausedRemaining !== null) {
    s.phaseEndsAt = now + s.pausedRemaining
    // 作答時間要扣掉暫停的時間，作答秒數才公平
    if (s.phase === 'answering' && s.answeringStartedAt !== null && s.pausedAt !== null) {
      s.answeringStartedAt += now - s.pausedAt
    }
  }
  const auto = s.pausedAuto
  s.paused = false
  s.pausedAt = null
  s.pausedRemaining = null
  s.pausedAuto = null
  // 繼續後至少留 2 秒，讓大家看清楚
  if (auto !== null && s.settings.autoAdvance) s.autoAt = now + Math.max(auto, 2000)
  else rescheduleAuto(s, now)
  return OK
}

function startPrepare(s: GameState, now: number): void {
  const q = currentQuestion(s)!
  s.lastRoundId = q.roundId
  s.phase = 'prepare'
  s.phaseEndsAt = now + PREPARE_MS
  s.answeringStartedAt = null
  s.answers[s.qIndex] = {}
  s.vipAnswers[s.qIndex] = {}
  delete s.results[s.qIndex]
}

/** 依時間推進：準備 → 作答 → 截止。回傳狀態是否改變 */
export function tick(s: GameState, now: number): boolean {
  if (s.paused) return false
  if (s.autoAt !== null && now >= s.autoAt) {
    s.autoAt = null
    if (s.phase === 'reveal') advance(s, now)
    else if (s.phase === 'round_intro') beginRound(s, now)
    return true
  }
  if (s.phase === 'prepare' && s.phaseEndsAt !== null && now >= s.phaseEndsAt) {
    const q = currentQuestion(s)!
    s.phase = 'answering'
    s.answeringStartedAt = s.phaseEndsAt
    s.phaseEndsAt = s.answeringStartedAt + q.seconds * 1000
    // 時間可能已經過了很久（例如伺服器重啟），再推進一次
    tick(s, now)
    return true
  }
  if (s.phase === 'answering' && s.phaseEndsAt !== null && now >= s.phaseEndsAt + GRACE_MS) {
    close(s, now)
    return true
  }
  return false
}

/** 下一次需要叫醒伺服器的時間 */
export function nextWakeAt(s: GameState): number | null {
  if (s.paused) return null
  if (s.autoAt !== null) return s.autoAt
  if (s.phase === 'prepare' && s.phaseEndsAt) return s.phaseEndsAt
  if (s.phase === 'answering' && s.phaseEndsAt) return s.phaseEndsAt + GRACE_MS
  return null
}

// ---------- 作答 ----------

export type AnswerResult = { ok: true; closed: boolean } | { ok: false; error: string }

export function answer(
  s: GameState, who: { kind: 'player' | 'vip'; id: string }, choice: Choice, now: number,
): AnswerResult {
  if (choice !== 'A' && choice !== 'B') return { ok: false, error: '無效的選項' }
  if (s.paused) return { ok: false, error: '主持人暫停中，請稍候' }
  if (s.phase !== 'answering' || s.answeringStartedAt === null || s.phaseEndsAt === null) {
    return { ok: false, error: '現在不能作答' }
  }
  if (now > s.phaseEndsAt + GRACE_MS) return { ok: false, error: '時間到了' }
  const ms = Math.max(0, now - s.answeringStartedAt)
  if (who.kind === 'player') {
    const p = s.players[who.id]
    if (!p) return { ok: false, error: '找不到玩家' }
    const book = (s.answers[s.qIndex] ??= {})
    if (book[p.id]) return { ok: false, error: '已經作答過了' }
    book[p.id] = { choice, ms }
  } else {
    if (!s.vips[who.id]) return { ok: false, error: '找不到特別來賓' }
    const book = (s.vipAnswers[s.qIndex] ??= {})
    if (book[who.id]) return { ok: false, error: '已經作答過了' }
    book[who.id] = { choice, ms }
  }
  if (allRequiredAnswered(s)) {
    close(s, now)
    return { ok: true, closed: true }
  }
  return { ok: true, closed: false }
}

/** 所有玩家（以及 C 類的指定人物）都作答了，就提早截止 */
function allRequiredAnswered(s: GameState): boolean {
  const q = currentQuestion(s)
  if (!q) return false
  const book = s.answers[s.qIndex] ?? {}
  const players = allPlayers(s)
  if (players.length === 0) return false
  if (!players.every((p) => book[p.id])) return false
  if (q.type === 'C') return !!q.vipPreset || !!(q.vipId && s.vipAnswers[s.qIndex]?.[q.vipId])
  return true
}

export function answeredCount(s: GameState): number {
  return Object.keys(s.answers[s.qIndex] ?? {}).length
}

/** 截止作答：C 類若指定人物沒作答，等主持人代選 */
function close(s: GameState, now: number): void {
  const q = currentQuestion(s)!
  s.phaseEndsAt = null
  if (q.type === 'C') {
    // 事先填好的答案優先；沒填才看指定人物現場作答
    const choice = q.vipPreset ?? (q.vipId ? s.vipAnswers[s.qIndex]?.[q.vipId]?.choice : undefined)
    if (!choice) {
      s.phase = 'judging'
      return
    }
    reveal(s, choice, false, now)
    return
  }
  reveal(s, null, false, now)
}

export function hostPick(s: GameState, choice: Choice, now: number): StepResult {
  if (s.phase !== 'judging') return fail('目前不需要代選')
  if (choice !== 'A' && choice !== 'B') return fail('無效的選項')
  clearPauseAndAuto(s)
  reveal(s, choice, true, now)
  return OK
}

// ---------- 判定 ----------

export function judge(
  q: Question,
  players: string[],
  book: Record<string, AnswerRec>,
  vipChoice: Choice | null,
): Omit<QResult, 'hostPicked'> {
  const counts = { A: 0, B: 0, none: 0 }
  for (const id of players) {
    const a = book[id]
    if (!a) counts.none++
    else counts[a.choice]++
  }

  let outcome: QResult['outcome']
  let winner: Choice | null = null
  if (q.type === 'A') {
    winner = q.correct ?? 'A'
    outcome = winner
  } else if (q.type === 'B') {
    if (counts.A === counts.B) {
      outcome = 'tie'
    } else {
      const more: Choice = counts.A > counts.B ? 'A' : 'B'
      winner = q.survive === 'minority' ? (more === 'A' ? 'B' : 'A') : more
      outcome = winner
    }
  } else {
    winner = vipChoice ?? 'A'
    outcome = winner
  }

  // 平手：有作答的人都得分；其餘：選對的人得分。沒作答不得分。
  const scorers = players.filter((id) => {
    const a = book[id]
    return !!a && (winner === null || a.choice === winner)
  })
  if (outcome !== 'tie' && scorers.length === 0) outcome = 'none'

  return { outcome, winner, counts, scorers, vipChoice: q.type === 'C' ? vipChoice : null }
}

/** 分數只留兩位小數，避免浮點誤差 */
export const round2 = (n: number) => Math.round(n * 100) / 100

/** 這一題答對可拿幾分：搶快關卡 1～2 分（依剩餘時間比例），其他關卡固定 1 分 */
export function pointsFor(s: GameState, q: Question, ms: number): number {
  const speed = !!s.bank.rounds.find((r) => r.id === q.roundId)?.speed
  if (!speed) return 1
  const total = q.seconds * 1000
  return round2(1 + Math.min(1, Math.max(0, (total - ms) / total)))
}

function reveal(s: GameState, vipChoice: Choice | null, hostPicked: boolean, now: number): void {
  const q = currentQuestion(s)!
  const book = s.answers[s.qIndex] ?? {}
  const res = judge(q, allPlayers(s).map((p) => p.id), book, vipChoice)
  const points: Record<string, number> = {}
  for (const pid of res.scorers) points[pid] = pointsFor(s, q, book[pid]?.ms ?? 0)
  s.results[s.qIndex] = { ...res, points, hostPicked }
  s.phase = 'reveal'
  s.phaseEndsAt = null
  scheduleAuto(s, now, s.settings.revealSeconds)
}

// ---------- 主持人工具 ----------

/** 撤銷本題：本題不計分，下一次「下一題」會重出同一題 */
export function undo(s: GameState): StepResult {
  if (!['reveal', 'judging', 'prepare', 'answering', 'round_intro'].includes(s.phase)) return fail('目前沒有可以撤銷的題目')
  clearPauseAndAuto(s)
  delete s.results[s.qIndex]
  delete s.answers[s.qIndex]
  delete s.vipAnswers[s.qIndex]
  s.qIndex -= 1
  s.lastRoundId = s.qIndex >= 0 ? s.bank.questions[s.qIndex]?.roundId ?? null : null
  s.phase = s.qIndex < 0 ? 'lobby' : 'standby'
  s.phaseEndsAt = null
  s.answeringStartedAt = null
  return OK
}

/** 跳過本題：不計結果，下一題接著出 */
export function skip(s: GameState): StepResult {
  if (!['prepare', 'answering', 'judging', 'round_intro'].includes(s.phase)) return fail('目前沒有進行中的題目')
  clearPauseAndAuto(s)
  delete s.answers[s.qIndex]
  delete s.vipAnswers[s.qIndex]
  s.results[s.qIndex] = {
    outcome: 'skipped', winner: null, counts: { A: 0, B: 0, none: 0 }, scorers: [], vipChoice: null, hostPicked: false,
  }
  s.phase = 'standby'
  s.phaseEndsAt = null
  s.answeringStartedAt = null
  return OK
}

export function finish(s: GameState): void {
  clearPauseAndAuto(s)
  s.phase = 'finished'
  s.phaseEndsAt = null
}

// ---------- 計分與排名 ----------

/** 依分數排名：分數高者在前；同分時，得分題目的作答總時間短者在前；再同就比加入順序 */
export function ranking(s: GameState): RankEntry[] {
  const score = new Map<string, number>()
  const scoreMs = new Map<string, number>()
  const answered = new Map<string, number>()
  for (const [qi, res] of Object.entries(s.results)) {
    const book = s.answers[Number(qi)] ?? {}
    for (const pid of Object.keys(book)) answered.set(pid, (answered.get(pid) ?? 0) + 1)
    for (const pid of res.scorers) {
      score.set(pid, round2((score.get(pid) ?? 0) + (res.points?.[pid] ?? 1)))
      scoreMs.set(pid, (scoreMs.get(pid) ?? 0) + (book[pid]?.ms ?? 0))
    }
  }
  const list = Object.values(s.players)
    .map((p) => ({ id: p.id, name: p.name, score: score.get(p.id) ?? 0, scoreMs: scoreMs.get(p.id) ?? 0, answered: answered.get(p.id) ?? 0, joinedAt: p.joinedAt }))
    .sort((a, b) => b.score - a.score || a.scoreMs - b.scoreMs || a.joinedAt - b.joinedAt)
  return list.map(({ joinedAt: _, ...e }, i) => ({ ...e, rank: i + 1 }))
}

// ---------- 結算 ----------

export function summarize(s: GameState): Summary {
  const rank = ranking(s)
  const qs = s.bank.questions

  const players = rank.map((e) => {
    let totalMs = 0
    for (const [qi] of Object.entries(s.results)) {
      const a = s.answers[Number(qi)]?.[e.id]
      if (a) totalMs += a.ms
    }
    return { ...e, avgMs: e.answered ? Math.round(totalMs / e.answered) : null }
  })

  const questions = qs.map((q, index) => {
    const res = s.results[index] ?? null
    let fastest: string | null = null
    if (res?.scorers.length) {
      let best = Infinity
      for (const pid of res.scorers) {
        const a = s.answers[index]?.[pid]
        if (a && a.ms < best) {
          best = a.ms
          fastest = s.players[pid]?.name ?? null
        }
      }
    }
    return { index, text: q.text, result: res, fastest }
  }).filter((q) => q.result)

  // 以公布結果裡指定人物的選擇為準（現場作答、事先填好、主持人代選都算）
  const vipFans = Object.values(s.vips).map((v) => {
    const matches = new Map<string, number>()
    let questions = 0
    for (const [qi, res] of Object.entries(s.results)) {
      const q = qs[Number(qi)]
      if (!q || q.type !== 'C' || q.vipId !== v.id || !res.vipChoice) continue
      questions++
      for (const [pid, a] of Object.entries(s.answers[Number(qi)] ?? {})) {
        if (a.choice === res.vipChoice) matches.set(pid, (matches.get(pid) ?? 0) + 1)
      }
    }
    const ranking = [...matches.entries()]
      .map(([pid, m]) => ({ name: s.players[pid]?.name ?? '?', matches: m }))
      .sort((a, b) => b.matches - a.matches)
      .slice(0, 10)
    return { vipId: v.id, vipName: v.name, questions, ranking }
  }).filter((f) => f.questions > 0)

  return {
    winners: rank.slice(0, s.settings.prizeCount),
    players,
    questions,
    vipFans,
  }
}

// ---------- 題庫驗證 ----------

export function validateBank(bank: Bank, vips: Record<string, Vip>): string | null {
  if (!bank || !Array.isArray(bank.rounds) || !Array.isArray(bank.questions)) return '題庫格式錯誤'
  const ids = new Set<string>()
  for (const [i, q] of bank.questions.entries()) {
    const label = `第 ${i + 1} 題`
    if (!q.id || ids.has(q.id)) return `${label}：id 重複或空白`
    ids.add(q.id)
    if (!q.text?.trim()) return `${label}：缺少題目文字`
    if (!q.optionA?.trim() || !q.optionB?.trim()) return `${label}：缺少選項文字`
    if (!['A', 'B', 'C'].includes(q.type)) return `${label}：類型必須是 A、B 或 C`
    if (q.type === 'A' && q.correct !== 'A' && q.correct !== 'B') return `${label}：A 類需要設定正確答案`
    if (q.type === 'B' && q.survive !== 'majority' && q.survive !== 'minority') return `${label}：B 類需要設定多數或少數存活`
    if (q.type === 'C' && (!q.vipId || !vips[q.vipId])) return `${label}：C 類需要指定人物`
    if (q.vipPreset != null && q.vipPreset !== 'A' && q.vipPreset !== 'B') return `${label}：預設答案只能是 A 或 B`
    if (!(q.seconds >= 5 && q.seconds <= 60)) return `${label}：作答秒數需介於 5～60`
    for (const img of [q.image, q.imageA, q.imageB]) if (img && !isImageUrl(img)) return `${label}：圖片網址格式錯誤`
    if (q.roundId && !bank.rounds.some((r) => r.id === q.roundId)) return `${label}：找不到所屬關卡`
  }
  const rids = new Set<string>()
  for (const [i, r] of bank.rounds.entries()) {
    if (!r.id || rids.has(r.id)) return `第 ${i + 1} 關：id 重複或空白`
    rids.add(r.id)
    if (!r.title?.trim()) return `第 ${i + 1} 關：缺少關卡名稱`
  }
  return null
}

/** 只接受本站上傳的圖片 */
export function isImageUrl(u: string): boolean {
  return /^\/img\/[a-z0-9]{6,32}$/.test(u)
}

/** 題庫與指定人物用到的圖片 id */
export function referencedImages(bank: Bank, vips: Record<string, Vip>): Set<string> {
  const used = new Set<string>()
  const add = (u?: string | null) => {
    if (u && isImageUrl(u)) used.add(u.slice(5))
  }
  for (const q of bank.questions) {
    add(q.image)
    add(q.imageA)
    add(q.imageB)
  }
  for (const v of Object.values(vips)) add(v.photo)
  return used
}
