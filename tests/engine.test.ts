import { describe, expect, it } from 'vitest'
import {
  pause, resume, nextWakeAt,
  referencedImages,
  ranking,
  advance, answer, beginRound, createState, GRACE_MS, hostPick, join, judge, PREPARE_MS, skip, summarize, tick, undo,
  validateBank,
} from '../shared/engine'
import { playerMe, publicState, vipMe } from '../shared/views'
import type { Bank, GameState, Question, Vip } from '../shared/types'

const VIPS: Record<string, Vip> = { kevin: { id: 'kevin', name: 'Kevin', token: 't', photo: null } }

function bankOf(...qs: Partial<Question>[]): Bank {
  return {
    rounds: [{ id: 'r1', title: '第一關', description: '' }],
    questions: qs.map((q, i) => ({
      id: `q${i}`, roundId: 'r1', text: `Q${i}`, optionA: 'a', optionB: 'b', type: 'A', correct: 'A', seconds: 10, ...q,
    }) as Question),
  }
}

function setup(bank: Bank, names: string[]) {
  const s = createState(bank, structuredClone(VIPS))
  const ids = names.map((n) => {
    const r = join(s, n, 0)
    if (!r.ok) throw new Error(r.error)
    return r.player.id
  })
  return { s, ids }
}

/** 開始下一題並進入作答階段，回傳作答開始時間 */
function toAnswering(s: GameState, now = 1000): number {
  expect(advance(s, now).ok).toBe(true)
  if (s.phase === 'round_intro') beginRound(s, now)
  expect(s.phase).toBe('prepare')
  tick(s, now + PREPARE_MS)
  expect(s.phase).toBe('answering')
  return now + PREPARE_MS
}

describe('join', () => {
  it('驗證暱稱', () => {
    const s = createState(bankOf({}), structuredClone(VIPS))
    expect(join(s, '  ', 0)).toMatchObject({ ok: false })
    expect(join(s, '一二三四五六七八九十一二三', 0)).toMatchObject({ ok: false })
    expect(join(s, ' KEVIN ', 0)).toMatchObject({ ok: false, error: '這個名字保留給特別來賓' })
    expect(join(s, 'Amy', 0)).toMatchObject({ ok: true })
    expect(join(s, ' amy ', 0)).toMatchObject({ ok: false, error: '這個暱稱已經有人用了' })
  })

  it('開始後不能加入', () => {
    const { s } = setup(bankOf({}), ['a'])
    advance(s, 0)
    expect(join(s, 'b', 0)).toMatchObject({ ok: false, error: '遊戲已經開始，無法加入' })
  })
})

describe('judge（積分制）', () => {
  const q = (p: Partial<Question>) => ({ id: 'x', roundId: 'r', text: '', optionA: '', optionB: '', seconds: 10, ...p }) as Question
  const book = (m: Record<string, 'A' | 'B'>) =>
    Object.fromEntries(Object.entries(m).map(([k, c]) => [k, { choice: c, ms: 1 }]))

  it('A 類：選對的人得分，選錯和沒作答不得分', () => {
    const r = judge(q({ type: 'A', correct: 'B' }), ['1', '2', '3'], book({ 1: 'A', 2: 'B' }), null)
    expect(r.winner).toBe('B')
    expect(r.scorers).toEqual(['2'])
    expect(r.counts).toEqual({ A: 1, B: 1, none: 1 })
  })

  it('B 類：多數得分與少數得分', () => {
    const b = book({ 1: 'A', 2: 'A', 3: 'B' })
    expect(judge(q({ type: 'B', survive: 'majority' }), ['1', '2', '3'], b, null).scorers).toEqual(['1', '2'])
    expect(judge(q({ type: 'B', survive: 'minority' }), ['1', '2', '3'], b, null).scorers).toEqual(['3'])
  })

  it('B 類平手：有作答的人都得分', () => {
    const r = judge(q({ type: 'B', survive: 'majority' }), ['1', '2', '3'], book({ 1: 'A', 2: 'B' }), null)
    expect(r.outcome).toBe('tie')
    expect(r.scorers).toEqual(['1', '2'])
  })

  it('沒有人答對：outcome 為 none', () => {
    const r = judge(q({ type: 'A', correct: 'B' }), ['1', '2'], book({ 1: 'A', 2: 'A' }), null)
    expect(r.outcome).toBe('none')
    expect(r.scorers).toEqual([])
  })

  it('C 類以指定人物為準', () => {
    const r = judge(q({ type: 'C', vipId: 'kevin' }), ['1', '2'], book({ 1: 'A', 2: 'B' }), 'B')
    expect(r.scorers).toEqual(['2'])
    expect(r.vipChoice).toBe('B')
  })
})

describe('流程（積分制）', () => {
  it('答錯不會淘汰，下一題照樣能作答並得分', () => {
    const { s, ids } = setup(bankOf({ correct: 'A' }, { correct: 'B' }), ['a', 'b'])
    let t = toAnswering(s)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t + 1200)
    expect(answer(s, { kind: 'player', id: ids[0]! }, 'B', t + 1300)).toMatchObject({ ok: false })
    answer(s, { kind: 'player', id: ids[1]! }, 'B', t + 2000)
    expect(s.phase).toBe('reveal') // 所有人都答了，提早截止
    expect(s.results[0]!.scorers).toEqual([ids[0]])
    t = toAnswering(s, t + 20_000)
    answer(s, { kind: 'player', id: ids[1]! }, 'B', t + 500)
    expect(s.phase).toBe('answering')
    tick(s, t + 10_000 + GRACE_MS)
    expect(s.phase).toBe('reveal')
    expect(s.results[1]!.scorers).toEqual([ids[1]])
    expect(ranking(s).map((e) => e.score)).toEqual([1, 1])
  })

  it('排名：分數高者在前，同分比得分題目的作答總時間', () => {
    const { s, ids } = setup(bankOf({ correct: 'A' }, { correct: 'A' }), ['a', 'b', 'c'])
    let t = toAnswering(s)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t + 3000) // a 3 秒
    answer(s, { kind: 'player', id: ids[1]! }, 'A', t + 1000) // b 1 秒
    answer(s, { kind: 'player', id: ids[2]! }, 'B', t + 500)
    t = toAnswering(s, t + 20_000)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t + 1000)
    answer(s, { kind: 'player', id: ids[1]! }, 'A', t + 2000)
    answer(s, { kind: 'player', id: ids[2]! }, 'A', t + 100)
    const r = ranking(s)
    expect(r.map((e) => [e.name, e.score, e.scoreMs, e.rank])).toEqual([
      ['b', 2, 3000, 1], ['a', 2, 4000, 2], ['c', 1, 100, 3],
    ])
  })

  it('手機的 me 會帶本題是否得分、分數與名次', () => {
    const { s, ids } = setup(bankOf({ correct: 'A' }), ['a', 'b'])
    const t = toAnswering(s)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t)
    answer(s, { kind: 'player', id: ids[1]! }, 'B', t)
    expect(playerMe(s, ids[0]!)).toMatchObject({ scored: true, score: 1, rank: 1 })
    expect(playerMe(s, ids[1]!)).toMatchObject({ scored: false, score: 0, rank: 2 })
    expect(publicState(s, t).leaderboard[0]).toMatchObject({ name: 'a', score: 1 })
  })

  it('關卡轉場只在換關時出現', () => {
    const bank = bankOf({}, {}, { roundId: 'r2' })
    bank.rounds.push({ id: 'r2', title: '第二關', description: '' })
    const { s, ids } = setup(bank, ['a'])
    advance(s, 0)
    expect(s.phase).toBe('round_intro')
    expect(publicState(s, 0).round?.title).toBe('第一關')
    beginRound(s, 0)
    tick(s, PREPARE_MS)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', PREPARE_MS)
    advance(s, 10_000)
    expect(s.phase).toBe('prepare')
    tick(s, 20_000)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', 20_000)
    advance(s, 30_000)
    expect(s.phase).toBe('round_intro')
  })

  it('C 類：指定人物沒作答時等主持人代選', () => {
    const { s, ids } = setup(bankOf({ type: 'C', vipId: 'kevin' }), ['a', 'b'])
    const t = toAnswering(s)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t)
    answer(s, { kind: 'player', id: ids[1]! }, 'B', t)
    expect(s.phase).toBe('answering') // 指定人物還沒作答，不提早截止
    tick(s, t + 10_000 + GRACE_MS)
    expect(s.phase).toBe('judging')
    expect(hostPick(s, 'B', t + 20_000).ok).toBe(true)
    expect(s.results[0]).toMatchObject({ winner: 'B', hostPicked: true, scorers: [ids[1]] })
  })

  it('C 類：指定人物作答後提早截止，且選擇不外流', () => {
    const { s, ids } = setup(bankOf({ type: 'C', vipId: 'kevin' }), ['a', 'b'])
    const t = toAnswering(s)
    answer(s, { kind: 'vip', id: 'kevin' }, 'A', t)
    expect(JSON.stringify(publicState(s, t))).not.toContain('"vipChoice"')
    expect(vipMe(s, 'kevin')).toMatchObject({ answered: true, choice: null })
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t)
    answer(s, { kind: 'player', id: ids[1]! }, 'B', t)
    expect(s.phase).toBe('reveal')
    expect(s.results[0]).toMatchObject({ winner: 'A', vipChoice: 'A', hostPicked: false })
  })

  it('公布前不外流 A 類正確答案', () => {
    const { s } = setup(bankOf({ type: 'A', correct: 'B' }), ['a'])
    toAnswering(s)
    expect(JSON.stringify(publicState(s, 0))).not.toContain('correct')
  })

  it('撤銷本題：分數收回並重出同一題', () => {
    const { s, ids } = setup(bankOf({ correct: 'A' }, {}), ['a'])
    const t = toAnswering(s)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t)
    expect(ranking(s)[0]!.score).toBe(1)
    expect(undo(s).ok).toBe(true)
    expect(ranking(s)[0]!.score).toBe(0)
    expect(s.phase).toBe('lobby')
    advance(s, 0)
    expect(s.qIndex).toBe(0)
  })

  it('跳過本題不計分，接著出下一題', () => {
    const { s } = setup(bankOf({}, {}), ['a'])
    toAnswering(s)
    expect(skip(s).ok).toBe(true)
    expect(s.phase).toBe('standby')
    advance(s, 0)
    expect(s.qIndex).toBe(1)
  })

  it('結算列出前 N 名得獎者', () => {
    const names = Array.from({ length: 25 }, (_, i) => `p${i}`)
    const { s, ids } = setup(bankOf({ correct: 'A' }), names)
    s.settings.prizeCount = 20
    const t = toAnswering(s)
    answer(s, { kind: 'vip', id: 'kevin' }, 'A', t)
    ids.forEach((id, i) => answer(s, { kind: 'player', id }, i < 22 ? 'A' : 'B', t + 100 * (i + 1)))
    advance(s, t + 10_000)
    expect(s.phase).toBe('finished')
    const sum = summarize(s)
    expect(sum.winners).toHaveLength(20)
    expect(sum.winners[0]).toMatchObject({ name: 'p0', score: 1, rank: 1 })
    expect(sum.players.at(-1)!.score).toBe(0)
    expect(sum.questions[0]!.fastest).toBe('p0')
    expect(sum.vipFans).toEqual([]) // 沒有 C 類題目就不列
  })
})

describe('validateBank', () => {
  it('檢查必填欄位', () => {
    expect(validateBank(bankOf({ type: 'C' }), VIPS)).toContain('指定人物')
    expect(validateBank(bankOf({ type: 'B' }), VIPS)).toContain('多數或少數')
    expect(validateBank(bankOf({ type: 'C', vipId: 'kevin' }), VIPS)).toBeNull()
  })
})

describe('圖片', () => {
  it('只接受本站上傳的圖片網址', () => {
    expect(validateBank(bankOf({ image: '/img/abcdef123456' }), VIPS)).toBeNull()
    expect(validateBank(bankOf({ image: 'https://evil.example/x.png' }), VIPS)).toContain('圖片網址')
    expect(validateBank(bankOf({ imageA: 'javascript:alert(1)' }), VIPS)).toContain('圖片網址')
  })

  it('找出題庫與指定人物用到的圖片', () => {
    const bank = bankOf({ image: '/img/aaaaaa111111', imageB: '/img/bbbbbb222222' })
    const vips = { kevin: { ...VIPS.kevin!, photo: '/img/cccccc333333' } }
    expect([...referencedImages(bank, vips)].sort()).toEqual(['aaaaaa111111', 'bbbbbb222222', 'cccccc333333'])
  })

  it('檢查關卡', () => {
    expect(validateBank(bankOf({ roundId: 'nope' }), VIPS)).toContain('找不到所屬關卡')
  })
})

describe('預設題庫', () => {
  it('尾牙題庫通過驗證：知識 8 題、從眾 12 題、選少 11 題', async () => {
    const { SEED_BANK, SEED_VIPS } = await import('../shared/seed')
    const b2027 = (await import('../samples/bank-2027.json')).default
    const test = (await import('../samples/test-bank.json')).default
    expect(validateBank(SEED_BANK, SEED_VIPS)).toBeNull()
    expect(validateBank(b2027 as unknown as Bank, SEED_VIPS)).toBeNull()
    expect(validateBank(test as unknown as Bank, VIPS)).toBeNull()
    expect(SEED_BANK.rounds).toHaveLength(3)
    expect(SEED_BANK.questions.filter((q) => q.roundId === 'r1')).toHaveLength(8)
    expect(SEED_BANK.questions.filter((q) => q.survive === 'majority')).toHaveLength(12)
    expect(SEED_BANK.questions.filter((q) => q.survive === 'minority')).toHaveLength(11)
  })
})

describe('自動進行與暫停', () => {
  it('公布後自動下一題，關卡轉場後自動出題', () => {
    const bank = bankOf({ correct: 'A' }, { correct: 'A', roundId: 'r2' })
    bank.rounds.push({ id: 'r2', title: '第二關', description: '' })
    const { s, ids } = setup(bank, ['a', 'b'])
    advance(s, 0)
    expect(s.phase).toBe('round_intro')
    expect(s.autoAt).toBe(s.settings.introSeconds * 1000)
    const introAt = s.autoAt!
    tick(s, introAt)
    expect(s.phase).toBe('prepare')
    const t = introAt + PREPARE_MS
    tick(s, t)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t + 100)
    answer(s, { kind: 'player', id: ids[1]! }, 'A', t + 200)
    expect(s.phase).toBe('reveal')
    expect(s.autoAt).toBe(t + 200 + s.settings.revealSeconds * 1000)
    expect(nextWakeAt(s)).toBe(s.autoAt)
    tick(s, s.autoAt!)
    expect(s.phase).toBe('round_intro') // 換到第二關
    expect(s.qIndex).toBe(1)
  })

  it('關閉自動進行時不排定', () => {
    const { s, ids } = setup(bankOf({ correct: 'A' }, {}), ['a'])
    s.settings.autoAdvance = false
    const t = toAnswering(s)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t)
    expect(s.phase).toBe('reveal')
    expect(s.autoAt).toBeNull()
  })

  it('作答中暫停：倒數凍結、不能作答；繼續後補回時間且作答秒數不含暫停', () => {
    const { s, ids } = setup(bankOf({ correct: 'A', seconds: 15 }, {}), ['a', 'b'])
    const t = toAnswering(s)
    expect(pause(s, t + 5000).ok).toBe(true)
    expect(s.pausedRemaining).toBe(10_000)
    expect(s.phaseEndsAt).toBeNull()
    expect(answer(s, { kind: 'player', id: ids[0]! }, 'A', t + 6000)).toMatchObject({ ok: false })
    expect(tick(s, t + 100_000)).toBe(false) // 暫停時不會截止
    expect(resume(s, t + 65_000).ok).toBe(true)
    expect(s.phaseEndsAt).toBe(t + 75_000)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t + 66_000)
    expect(s.answers[0]![ids[0]!]!.ms).toBe(6000) // 5 秒 + 暫停後的 1 秒
  })

  it('公布時暫停會停住自動下一題，繼續後再排定', () => {
    const { s, ids } = setup(bankOf({ correct: 'A' }, {}), ['a'])
    const t = toAnswering(s)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t)
    const due = s.autoAt!
    pause(s, t + 1000)
    expect(s.autoAt).toBeNull()
    expect(tick(s, due + 10_000)).toBe(false)
    expect(s.phase).toBe('reveal')
    resume(s, t + 50_000)
    expect(s.autoAt).toBe(t + 50_000 + (due - (t + 1000)))
  })

  it('主持人手動下一題會解除暫停', () => {
    const { s, ids } = setup(bankOf({ correct: 'A' }, {}), ['a'])
    const t = toAnswering(s)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t)
    pause(s, t)
    advance(s, t + 1000)
    expect(s.paused).toBe(false)
    expect(s.phase).toBe('prepare')
  })
})

describe('C 類事先填好的答案', () => {
  it('有預設答案就不用等指定人物，所有玩家答完即公布', () => {
    const { s, ids } = setup(bankOf({ type: 'C', vipId: 'kevin', vipPreset: 'B' }), ['a', 'b'])
    const t = toAnswering(s)
    expect(publicState(s, t).question).toMatchObject({ vipPreset: true })
    expect(JSON.stringify(publicState(s, t))).not.toContain('"vipChoice"')
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t)
    answer(s, { kind: 'player', id: ids[1]! }, 'B', t)
    expect(s.phase).toBe('reveal')
    expect(s.results[0]).toMatchObject({ winner: 'B', vipChoice: 'B', hostPicked: false, scorers: [ids[1]] })
  })

  it('時間到也直接用預設答案，不會停在等待代選', () => {
    const { s } = setup(bankOf({ type: 'C', vipId: 'kevin', vipPreset: 'A' }), ['a'])
    const t = toAnswering(s)
    tick(s, t + 10_000 + GRACE_MS)
    expect(s.phase).toBe('reveal')
  })

  it('預設答案優先於現場作答', () => {
    const { s, ids } = setup(bankOf({ type: 'C', vipId: 'kevin', vipPreset: 'A' }), ['a'])
    const t = toAnswering(s)
    answer(s, { kind: 'vip', id: 'kevin' }, 'B', t)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t)
    expect(s.results[0]!.vipChoice).toBe('A')
  })

  it('結算的「最懂指定人物」包含預設答案與主持人代選的題目', () => {
    const { s, ids } = setup(bankOf(
      { type: 'C', vipId: 'kevin', vipPreset: 'A' },
      { type: 'C', vipId: 'kevin' },
    ), ['a', 'b'])
    let t = toAnswering(s)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t)
    answer(s, { kind: 'player', id: ids[1]! }, 'B', t)
    t = toAnswering(s, t + 20_000)
    answer(s, { kind: 'player', id: ids[0]! }, 'B', t)
    answer(s, { kind: 'player', id: ids[1]! }, 'B', t)
    tick(s, t + 10_000 + GRACE_MS)
    hostPick(s, 'B', t + 12_000)
    advance(s, t + 20_000)
    const fans = summarize(s).vipFans
    expect(fans).toHaveLength(1)
    expect(fans[0]).toMatchObject({ vipName: 'Kevin', questions: 2 })
    expect(fans[0]!.ranking).toEqual([{ name: 'a', matches: 2 }, { name: 'b', matches: 1 }])
  })

  it('預設答案只能是 A 或 B', () => {
    expect(validateBank(bankOf({ type: 'C', vipId: 'kevin', vipPreset: 'X' as never }), VIPS)).toContain('預設答案')
  })
})

describe('搶快計分（第一關）', () => {
  const speedBank = (...qs: Partial<Question>[]): Bank => {
    const b = bankOf(...qs)
    b.rounds = [{ id: 'r1', title: '知識', description: '', speed: true }, { id: 'r2', title: '從眾', description: '' }]
    return b
  }

  it('答對得 1～2 分，越快越高；答錯 0 分', () => {
    const { s, ids } = setup(speedBank({ seconds: 10 }), ['快', '慢', '錯'])
    const t = toAnswering(s)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t + 1000) // 剩 90%
    answer(s, { kind: 'player', id: ids[1]! }, 'A', t + 7500) // 剩 25%
    answer(s, { kind: 'player', id: ids[2]! }, 'B', t + 500)
    expect(s.phase).toBe('reveal')
    const r = ranking(s)
    expect(r.map((e) => [e.name, e.score])).toEqual([['快', 1.9], ['慢', 1.25], ['錯', 0]])
    expect(playerMe(s, ids[0]!)).toMatchObject({ scored: true, gained: 1.9 })
    expect(playerMe(s, ids[2]!)).toMatchObject({ scored: false, gained: 0 })
    expect(publicState(s, t).question).toMatchObject({ speed: true })
    expect(JSON.stringify(publicState(s, t))).not.toContain('"points"')
  })

  it('非搶快關卡答對固定 1 分，總分保留兩位小數', () => {
    const { s, ids } = setup(speedBank({ seconds: 15 }, { roundId: 'r2', type: 'B', survive: 'majority' }), ['a'])
    let t = toAnswering(s)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t + 1000) // 1 + 14/15 = 1.93
    t = toAnswering(s, t + 20_000)
    answer(s, { kind: 'player', id: ids[0]! }, 'B', t + 9000)
    expect(playerMe(s, ids[0]!)).toMatchObject({ gained: 1, score: 2.93 })
  })

  it('撤銷本題會收回搶快分數', () => {
    const { s, ids } = setup(speedBank({}), ['a'])
    const t = toAnswering(s)
    answer(s, { kind: 'player', id: ids[0]! }, 'A', t + 100)
    expect(ranking(s)[0]!.score).toBeGreaterThan(1.9)
    undo(s)
    expect(ranking(s)[0]!.score).toBe(0)
  })

  it('尾牙題庫只有第一關搶快', async () => {
    const { SEED_BANK } = await import('../shared/seed')
    expect(SEED_BANK.rounds.map((r) => !!r.speed)).toEqual([true, false, false])
  })
})
