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
  /** 搶快計分：答對得 1～2 分，答越快分數越高（否則答對固定 1 分） */
  speed?: boolean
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
  /** C 類：事先填好的指定人物答案；有填就不用等他現場作答 */
  vipPreset?: Choice | null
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
  muted: boolean
  joinedAt: number
}

export interface AnswerRec {
  choice: Choice
  /** 從開始作答到按下的毫秒數 */
  ms: number
}

/** A／B：得分的一方；tie：平手（有作答的人都得分）；none：沒有人得分；skipped：跳過 */
export type Outcome = 'A' | 'B' | 'tie' | 'none' | 'skipped'

export interface QResult {
  outcome: Outcome
  /** 得分的一方；平手、跳過時為 null */
  winner: Choice | null
  /** 所有玩家的選擇分布 */
  counts: { A: number; B: number; none: number }
  /** 本題得分的玩家 id */
  scorers: string[]
  /** 每位得分玩家這題拿到的分數（舊資料沒有時視為 1 分） */
  points?: Record<string, number>
  /** C 類：指定人物的選擇 */
  vipChoice: Choice | null
  /** C 類：是否由主持人代選 */
  hostPicked: boolean
}

export interface Settings {
  /** 前幾名有獎 */
  prizeCount: number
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
  /** C 類：答案是否已事先填好（不透露內容） */
  vipPreset: boolean
  /** 這一關是否搶快計分 */
  speed: boolean
  seconds: number
}

export interface PublicResult extends Omit<QResult, 'scorers' | 'points'> {
  /** 本題得分人數 */
  scorerCount: number
  vipName: string | null
}

/** 排名：分數高者在前；同分時，得分題目的作答總時間短者在前 */
export interface RankEntry {
  id: string
  name: string
  rank: number
  score: number
  /** 得分題目的作答總毫秒數（同分時比這個） */
  scoreMs: number
  answered: number
}

export interface PlayerSummary extends RankEntry {
  avgMs: number | null
}

export interface Summary {
  /** 前 prizeCount 名 */
  winners: RankEntry[]
  players: PlayerSummary[]
  questions: { index: number; text: string; result: QResult | null; fastest: string | null }[]
  /** questions：這位指定人物有幾題 */
  vipFans: { vipId: string; vipName: string; questions: number; ranking: { name: string; matches: number }[] }[]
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
  playerCount: number
  players: { id: string; name: string }[]
  vips: { id: string; name: string; photo: string | null; answered: boolean }[]
  /** 目前排行榜前 10 名（公布結果與結算時才有） */
  leaderboard: RankEntry[]
  settings: Settings
  summary: Summary | null
}

export interface MeState {
  kind: 'player' | 'vip'
  id: string
  name: string
  /** 本題自己的作答（VIP 的選擇不回傳，只回傳已作答） */
  answered: boolean
  choice: Choice | null
  muted: boolean
  /** 公布時：本題是否得分 */
  scored: boolean | null
  /** 公布時：這題拿到幾分 */
  gained: number | null
  score: number
  rank: number | null
}

export interface AdminExtra {
  bank: Bank
  vips: Vip[]
  players: (Player & { online: boolean; score: number; rank: number })[]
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
