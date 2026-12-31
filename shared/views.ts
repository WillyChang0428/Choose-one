// 把完整的遊戲狀態轉成各角色可以看的資料。公布前絕不包含正確答案或指定人物的選擇。

import { answeredCount, currentQuestion, ranking, summarize } from './engine'
import type { AdminExtra, GameState, MeState, PublicQuestion, PublicResult, PublicState, RankEntry } from './types'

export function publicQuestion(s: GameState): PublicQuestion | null {
  const q = currentQuestion(s)
  if (!q) return null
  const round = s.bank.rounds.find((r) => r.id === q.roundId)
  return {
    index: s.qIndex,
    total: s.bank.questions.length,
    roundTitle: round?.title ?? '',
    roundDescription: round?.description ?? '',
    text: q.text,
    image: q.image ?? null,
    optionA: q.optionA,
    optionB: q.optionB,
    imageA: q.imageA ?? null,
    imageB: q.imageB ?? null,
    type: q.type,
    survive: q.type === 'B' ? q.survive ?? 'majority' : null,
    vipName: q.type === 'C' && q.vipId ? s.vips[q.vipId]?.name ?? null : null,
    vipPreset: q.type === 'C' && !!q.vipPreset,
    speed: !!round?.speed,
    seconds: q.seconds,
  }
}

function withoutScorers<T extends { scorers: string[]; points?: unknown }>(r: T): Omit<T, 'scorers' | 'points'> {
  const { scorers: _, points: __, ...rest } = r
  return rest
}

/** 每次廣播只算一次排名，再分給每位玩家 */
export function rankMap(rank: RankEntry[]): Map<string, RankEntry> {
  return new Map(rank.map((e) => [e.id, e]))
}

export function publicState(s: GameState, now: number, rank?: RankEntry[]): PublicState {
  const showQuestion = ['prepare', 'answering', 'judging', 'reveal'].includes(s.phase)
  const q = currentQuestion(s)
  const res = s.phase === 'reveal' ? s.results[s.qIndex] : undefined
  const result: PublicResult | null = res
    ? {
        ...withoutScorers(res),
        scorerCount: res.scorers.length,
        vipName: q?.type === 'C' && q.vipId ? s.vips[q.vipId]?.name ?? null : null,
      }
    : null
  const vipBook = s.vipAnswers[s.qIndex] ?? {}
  const round = s.phase === 'round_intro' && q ? s.bank.rounds.find((r) => r.id === q.roundId) ?? null : null
  return {
    phase: s.phase,
    now,
    phaseEndsAt: s.phaseEndsAt,
    paused: s.paused,
    pausedRemaining: s.pausedRemaining,
    autoAt: s.autoAt,
    question: showQuestion ? publicQuestion(s) : null,
    round,
    result,
    answeredCount: showQuestion ? answeredCount(s) : 0,
    playerCount: Object.keys(s.players).length,
    players: Object.values(s.players)
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((p) => ({ id: p.id, name: p.name })),
    vips: Object.values(s.vips).map((v) => ({
      id: v.id, name: v.name, photo: v.photo ?? null, answered: showQuestion && !!vipBook[v.id],
    })),
    leaderboard: s.phase === 'reveal' || s.phase === 'finished' ? (rank ?? ranking(s)).slice(0, 10) : [],
    settings: { ...s.settings },
    summary: s.phase === 'finished' ? summarize(s) : null,
  }
}

export function playerMe(s: GameState, playerId: string, ranks?: Map<string, RankEntry>): MeState | null {
  const p = s.players[playerId]
  if (!p) return null
  const a = s.answers[s.qIndex]?.[p.id]
  const mine = (ranks ?? rankMap(ranking(s))).get(p.id)
  const res = s.phase === 'reveal' ? s.results[s.qIndex] : undefined
  return {
    kind: 'player', id: p.id, name: p.name, answered: !!a, choice: a?.choice ?? null, muted: p.muted,
    scored: res ? res.scorers.includes(p.id) : null,
    gained: res ? (res.scorers.includes(p.id) ? res.points?.[p.id] ?? 1 : 0) : null,
    score: mine?.score ?? 0,
    rank: mine?.rank ?? null,
  }
}

export function vipMe(s: GameState, vipId: string): MeState | null {
  const v = s.vips[vipId]
  if (!v) return null
  const a = s.vipAnswers[s.qIndex]?.[v.id]
  // 指定人物的選擇不回傳到手機，避免旁人偷看
  return { kind: 'vip', id: v.id, name: v.name, answered: !!a, choice: null, muted: false, scored: null, gained: null, score: 0, rank: null }
}

export function adminExtra(
  s: GameState, online: { players: Set<string>; screens: number; vips: Set<string> }, ranks?: Map<string, RankEntry>,
): AdminExtra {
  const q = currentQuestion(s)
  const rm = ranks ?? rankMap(ranking(s))
  return {
    bank: s.bank,
    vips: Object.values(s.vips),
    players: Object.values(s.players)
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((p) => ({ ...p, token: '', online: online.players.has(p.id), score: rm.get(p.id)?.score ?? 0, rank: rm.get(p.id)?.rank ?? 0 })),
    online: { players: online.players.size, screens: online.screens, vips: [...online.vips] },
    currentQuestion: q,
    vipAnswer: q?.type === 'C' && q.vipId ? q.vipPreset ?? s.vipAnswers[s.qIndex]?.[q.vipId]?.choice ?? null : null,
  }
}
