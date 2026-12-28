// 把完整的遊戲狀態轉成各角色可以看的資料。公布前絕不包含正確答案或指定人物的選擇。

import { alivePlayers, answeredCount, currentQuestion, summarize, targetReached } from './engine'
import type { AdminExtra, GameState, MeState, PublicQuestion, PublicResult, PublicState } from './types'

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
    seconds: q.seconds,
  }
}

export function publicState(s: GameState, now: number): PublicState {
  const showQuestion = ['prepare', 'answering', 'judging', 'reveal'].includes(s.phase)
  const q = currentQuestion(s)
  const res = s.phase === 'reveal' ? s.results[s.qIndex] : undefined
  const result: PublicResult | null = res
    ? {
        ...res,
        eliminated: res.eliminated.map((id) => s.players[id]?.name ?? '?'),
        aliveAfter: alivePlayers(s).length,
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
    aliveCount: alivePlayers(s).length,
    playerCount: Object.keys(s.players).length,
    players: Object.values(s.players)
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((p) => ({ id: p.id, name: p.name, status: p.status })),
    vips: Object.values(s.vips).map((v) => ({
      id: v.id, name: v.name, photo: v.photo ?? null, answered: showQuestion && !!vipBook[v.id],
    })),
    targetReached: s.phase === 'reveal' && targetReached(s),
    settings: { ...s.settings },
    summary: s.phase === 'finished' ? summarize(s) : null,
  }
}

export function playerMe(s: GameState, playerId: string): MeState | null {
  const p = s.players[playerId]
  if (!p) return null
  const a = s.answers[s.qIndex]?.[p.id]
  return { kind: 'player', id: p.id, name: p.name, status: p.status, answered: !!a, choice: a?.choice ?? null, muted: p.muted }
}

export function vipMe(s: GameState, vipId: string): MeState | null {
  const v = s.vips[vipId]
  if (!v) return null
  const a = s.vipAnswers[s.qIndex]?.[v.id]
  // 指定人物的選擇不回傳到手機，避免旁人偷看
  return { kind: 'vip', id: v.id, name: v.name, status: 'vip', answered: !!a, choice: null, muted: false }
}

export function adminExtra(
  s: GameState, online: { players: Set<string>; screens: number; vips: Set<string> },
): AdminExtra {
  const q = currentQuestion(s)
  return {
    bank: s.bank,
    vips: Object.values(s.vips),
    players: Object.values(s.players)
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((p) => ({ ...p, token: '', online: online.players.has(p.id) })),
    online: { players: online.players.size, screens: online.screens, vips: [...online.vips] },
    currentQuestion: q,
    vipAnswer: q?.type === 'C' && q.vipId ? s.vipAnswers[s.qIndex]?.[q.vipId]?.choice ?? null : null,
  }
}
