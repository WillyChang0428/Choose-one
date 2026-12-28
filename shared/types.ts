// 前後端共用的型別。後端（Durable Object）與前端（Nuxt）都從這裡 import。

export type Choice = 'A' | 'B'

/** A：標準答案　B：多數決／少數決　C：跟指定人物一樣 */
export type QuestionType = 'A' | 'B' | 'C'

export type Phase =
  | 'lobby' // 大廳，等待開始
  | 'round_intro' // 關卡轉場，等主持人按「開始本關」
  | 'prepare' // 3 秒準備（預載圖片）
  | 'answering' // 作答中
  | 'judging' // C 類：指定人物沒作答，等主持人代選
  | 'reveal' // 公布結果
  | 'standby' // 題目被撤銷或跳過後，等主持人出下一題
  | 'finished' // 結算

export interface Round {
  id: string
  title: string
  description: string
}

export interface Question {
  id: string
  roundId: string
  text: string
  image?: string | null
  optionA: string
  optionB: string
  imageA?: string | null
  imageB?: string | null
  type: QuestionType
  /** A 類：正確答案 */
  correct?: Choice
  /** B 類：多數存活或少數存活 */
  survive?: 'majority' | 'minority'
  /** C 類：以哪位指定人物的作答為準 */
  vipId?: string
  /** 作答秒數 */
  seconds: number
}

export interface Bank {
  rounds: Round[]
  questions: Question[]
}

export interface Vip {
  id: string
  name: string
  token: string
  photo?: string | null
}

export interface Player {
  id: string
  name: string
  token: string
  status: 'alive' | 'out'
  /** 在第幾題（qIndex）被淘汰 */
  eliminatedAt: number | null
  muted: boolean
  joinedAt: number
}

export interface AnswerRec {
  choice: Choice
  /** 從開始作答到按下的毫秒數 */
  ms: number
  /** 作答當下是否為存活者（只有存活者的作答會影響淘汰） */
  alive: boolean
}

export type Outcome = 'A' | 'B' | 'tie' | 'void' | 'skipped'

export interface QResult {
  outcome: Outcome
  /** 存活的一方；平手、作廢、跳過時為 null */
  winner: Choice | null
  /** 存活者的選擇分布 */
  counts: { A: number; B: number; none: number }
  eliminated: string[]
  /** C 類：指定人物的選擇 */
  vipChoice: Choice | null
  /** C 類：是否由主持人代選 */
  hostPicked: boolean
}

export interface Settings {
  targetMin: number
  targetMax: number
  reactions: boolean
  /** 投影幕音量 0–100 */
  volume: number
  /** 背景音樂開關 */
  bgm: boolean
  /** 音效開關 */
  sfx: boolean
  /** 公布結果、關卡轉場後自動進行 */
  autoAdvance: boolean
  /** 公布結果停留秒數（之後自動下一題） */
  revealSeconds: number
  /** 關卡轉場停留秒數（之後自動出題） */
  introSeconds: number
}

export interface GameState {
  phase: Phase
  qIndex: number
  phaseEndsAt: number | null
  answeringStartedAt: number | null
  /** 自動進行的時間（公布結果、關卡轉場之後） */
  autoAt: number | null
  /** 主持人暫停中 */
  paused: boolean
  pausedAt: number | null
  /** 暫停時剩下的準備／作答時間 */
  pausedRemaining: number | null
  /** 暫停時剩下的自動進行時間 */
  pausedAuto: number | null
  /** 上一題實際出過的題目所屬關卡，用來判斷要不要播關卡轉場 */
  lastRoundId: string | null
  players: Record<string, Player>
  /** answers[qIndex][playerId] */
  answers: Record<number, Record<string, AnswerRec>>
  /** vipAnswers[qIndex][vipId] */
  vipAnswers: Record<number, Record<string, AnswerRec>>
  results: Record<number, QResult>
  settings: Settings
  bank: Bank
  vips: Record<string, Vip>
}

// ---------- 傳給前端的畫面資料 ----------

export interface PublicQuestion {
  index: number
  total: number
  roundTitle: string
  roundDescription: string
  text: string
  image: string | null
  optionA: string
  optionB: string
  imageA: string | null
  imageB: string | null
  type: QuestionType
  survive: 'majority' | 'minority' | null
  vipName: string | null
  seconds: number
}

export interface PublicResult extends Omit<QResult, 'eliminated'> {
  eliminated: string[] // 暱稱
  aliveAfter: number
  vipName: string | null
}

export interface PlayerSummary {
  id: string
  name: string
  status: 'alive' | 'out'
  eliminatedAt: number | null
  correct: number
  answered: number
  avgMs: number | null
  /** 淘汰後繼續作答的答對率 */
  ghostCorrect: number
  ghostAnswered: number
}

export interface Summary {
  survivors: string[]
  players: PlayerSummary[]
  questions: { index: number; text: string; result: QResult | null; fastest: string | null }[]
  vipFans: { vipId: string; vipName: string; ranking: { name: string; matches: number }[] }[]
}

export interface PublicState {
  phase: Phase
  now: number
  phaseEndsAt: number | null
  paused: boolean
  /** 暫停時凍結的剩餘毫秒數 */
  pausedRemaining: number | null
  /** 自動進入下一步的時間 */
  autoAt: number | null
  question: PublicQuestion | null
  round: Round | null
  result: PublicResult | null
  answeredCount: number
  aliveCount: number
  playerCount: number
  players: { id: string; name: string; status: 'alive' | 'out' }[]
  vips: { id: string; name: string; photo: string | null; answered: boolean }[]
  targetReached: boolean
  settings: Settings
  summary: Summary | null
}

export interface MeState {
  kind: 'player' | 'vip'
  id: string
  name: string
  status: 'alive' | 'out' | 'vip'
  /** 本題自己的作答（VIP 的選擇不回傳，只回傳已作答） */
  answered: boolean
  choice: Choice | null
  muted: boolean
}

export interface AdminExtra {
  bank: Bank
  vips: Vip[]
  players: (Player & { online: boolean })[]
  online: { players: number; screens: number; vips: string[] }
  currentQuestion: Question | null
  vipAnswer: Choice | null
}

// ---------- WebSocket 訊息 ----------

export type ServerMsg =
  | { t: 'state'; pub: PublicState; me?: MeState | null; admin?: AdminExtra }
  | { t: 'progress'; answeredCount: number; vipAnswered: string[] }
  | { t: 'react'; emoji: string; name: string; vip: boolean }
  | { t: 'error'; message: string }

export type AdminAction =
  | { action: 'start' }
  | { action: 'next' }
  | { action: 'beginRound' }
  | { action: 'pickVip'; choice: Choice }
  | { action: 'undo' }
  | { action: 'skip' }
  | { action: 'end' }
  | { action: 'pause' }
  | { action: 'resume' }
  | { action: 'reset' }
  | { action: 'setStatus'; playerId: string; status: 'alive' | 'out' }
  | { action: 'mute'; playerId: string; muted: boolean }
  | { action: 'kick'; playerId: string }
  | { action: 'settings'; settings: Partial<Settings> }
  | { action: 'saveBank'; bank: Bank }
  | { action: 'saveVips'; vips: { id?: string; name: string; photo?: string | null }[] }
  | { action: 'regenVipToken'; vipId: string }

export type ClientMsg =
  | { t: 'answer'; choice: Choice }
  | { t: 'react'; emoji: string }
  | ({ t: 'admin' } & AdminAction)

/** 觀戰表情：問號、加油、紅包、大便、耶穌、哭哭臉、拍手、火焰 */
export const EMOJIS = ['❓', '💪', '🧧', '💩', '✝️', '😭', '👏', '🔥'] as const
export const EMOJI_LABELS: Record<string, string> = {
  '❓': '問號', '💪': '加油', '🧧': '紅包', '💩': '大便', '✝️': '耶穌', '😭': '哭哭臉', '👏': '拍手', '🔥': '火焰',
}
