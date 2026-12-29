// 遊戲房間（Durable Object）：保存狀態、管理 WebSocket 連線、驅動計時。
// 遊戲規則都在 shared/engine.ts，這裡只負責 I/O。

import { DurableObject } from 'cloudflare:workers'
import * as E from '../shared/engine'
import { SEED_BANK, SEED_VIPS } from '../shared/seed'
import type { AdminAction, ClientMsg, GameState, RankEntry, ServerMsg, Vip } from '../shared/types'
import { EMOJIS } from '../shared/types'
import { adminExtra, playerMe, publicState, rankMap, vipMe } from '../shared/views'
import type { Env } from './index'

type Role = 'player' | 'vip' | 'screen' | 'admin'
interface Att { role: Role; id: string }

const CORE_KEYS = [
  'phase', 'qIndex', 'phaseEndsAt', 'answeringStartedAt', 'lastRoundId', 'results', 'vipAnswers', 'settings',
  'autoAt', 'paused', 'pausedAt', 'pausedRemaining', 'pausedAuto',
] as const

/** 表情：每人每秒最多 3 個 */
const REACT_LIMIT = 3
const REACT_WINDOW_MS = 1000

interface PubBundle { full: string; lite: string; ranks: Map<string, RankEntry> }
interface StoredImage { type: string; data: ArrayBuffer; createdAt: number }
const IMAGE_TYPES = ['image/webp', 'image/jpeg', 'image/png', 'image/gif']
const IMAGE_MAX_BYTES = 1_500_000

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })

export class GameRoom extends DurableObject<Env> {
  private s!: GameState
  private reactLog = new Map<string, number[]>()
  private broadcastTimer: ReturnType<typeof setTimeout> | null = null
  private adminTimer: ReturnType<typeof setTimeout> | null = null

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // 心跳由執行環境直接回應，不會喚醒休眠中的 Durable Object
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    ctx.blockConcurrencyWhile(() => this.load())
  }

  // ---------- 儲存 ----------

  private async load(): Promise<void> {
    const m = await this.ctx.storage.get<any>(['core', 'players', 'answers', 'bank', 'vips'])
    const bank = m.get('bank')
    if (!bank) {
      const vips: Record<string, Vip> = {}
      for (const v of Object.values(structuredClone(SEED_VIPS))) vips[v.id] = { ...v, token: E.randomId(24) }
      this.s = E.createState(structuredClone(SEED_BANK), vips)
      this.persist(true)
      return
    }
    this.s = E.createState(bank, m.get('vips') ?? {})
    Object.assign(this.s, m.get('core') ?? {})
    this.s.settings = { ...E.DEFAULT_SETTINGS, ...this.s.settings }
    // 舊版（淘汰制）的結果沒有 scorers，視為無效重來
    for (const [k, r] of Object.entries(this.s.results)) if (!Array.isArray((r as { scorers?: unknown }).scorers)) delete this.s.results[Number(k)]
    this.s.players = m.get('players') ?? {}
    this.s.answers = m.get('answers') ?? {}
    // 顯示名稱由「Kevin Lai」改為「Kevin」（全部資料載入完才存檔，避免蓋掉玩家資料）
    const kevin = this.s.vips.kevin
    if (kevin && kevin.name === 'Kevin Lai') {
      kevin.name = 'Kevin'
      this.persist(true)
    }
  }

  private persist(all = false): void {
    const core: Record<string, unknown> = {}
    for (const k of CORE_KEYS) core[k] = this.s[k]
    const entries: Record<string, unknown> = { core, players: this.s.players, answers: this.s.answers }
    if (all) {
      entries.bank = this.s.bank
      entries.vips = this.s.vips
    }
    // 不需要 await：輸出閘門會在寫入完成後才送出回應與訊息
    this.ctx.storage.put(entries).catch((e) => console.error('persist failed', e))
  }

  /** 狀態改變後：存檔、排定計時器、廣播 */
  private commit(all = false): void {
    this.persist(all)
    this.schedule()
    this.broadcast()
  }

  private schedule(): void {
    const at = E.nextWakeAt(this.s)
    if (at) this.ctx.storage.setAlarm(at).catch((e) => console.error('setAlarm failed', e))
    else this.ctx.storage.deleteAlarm().catch(() => {})
  }

  async alarm(): Promise<void> {
    if (E.tick(this.s, Date.now())) this.commit()
    else this.schedule()
  }

  // ---------- HTTP ----------

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/ws') return this.upgrade(request, url)
    if (url.pathname === '/api/join' && request.method === 'POST') {
      const body = await request.json<{ name?: string }>().catch(() => ({ name: '' }))
      const r = E.join(this.s, String(body.name ?? ''), Date.now())
      if (!r.ok) return json({ error: r.error }, 400)
      // 大量玩家同時加入時，合併廣播，避免每加入一人就推送給所有人
      this.persist()
      this.broadcastSoon()
      return json({ id: r.player.id, token: r.player.token, name: r.player.name })
    }
    if (url.pathname === '/api/health') return json({ ok: true, phase: this.s.phase, players: Object.keys(this.s.players).length })
    if (url.pathname.startsWith('/img/') && request.method === 'GET') return this.serveImage(url.pathname.slice(5))
    if (url.pathname === '/api/admin/image' && request.method === 'POST') return this.uploadImage(request)
    return json({ error: 'not found' }, 404)
  }

  // ---------- 圖片 ----------

  private async serveImage(id: string): Promise<Response> {
    if (!/^[a-z0-9]{6,32}$/.test(id)) return json({ error: 'not found' }, 404)
    const img = await this.ctx.storage.get<StoredImage>(`img:${id}`)
    if (!img) return json({ error: 'not found' }, 404)
    return new Response(img.data, {
      headers: { 'content-type': img.type, 'cache-control': 'public, max-age=31536000, immutable' },
    })
  }

  private async uploadImage(request: Request): Promise<Response> {
    const pw = this.env.ADMIN_PASSWORD
    if (!pw || request.headers.get('x-admin-key') !== pw) return json({ error: '密碼錯誤' }, 403)
    const type = (request.headers.get('content-type') ?? '').split(';')[0]!.trim()
    if (!IMAGE_TYPES.includes(type)) return json({ error: '只支援 WebP、JPEG、PNG、GIF 圖片' }, 415)
    const data = await request.arrayBuffer()
    if (data.byteLength === 0) return json({ error: '檔案是空的' }, 400)
    if (data.byteLength > IMAGE_MAX_BYTES) return json({ error: '圖片太大（上限 1.5 MB）' }, 413)
    const id = E.randomId(16)
    await this.ctx.storage.put(`img:${id}`, { type, data, createdAt: Date.now() } satisfies StoredImage)
    return json({ url: `/img/${id}` })
  }

  /** 刪除沒有被題庫或指定人物使用、且上傳超過 1 小時的圖片（剛上傳還沒存檔的不刪） */
  private async cleanupImages(): Promise<void> {
    const used = E.referencedImages(this.s.bank, this.s.vips)
    const all = await this.ctx.storage.list<StoredImage>({ prefix: 'img:' })
    const stale: string[] = []
    const cutoff = Date.now() - 60 * 60 * 1000
    for (const [key, img] of all) {
      if (!used.has(key.slice(4)) && img.createdAt < cutoff) stale.push(key)
    }
    if (stale.length) await this.ctx.storage.delete(stale)
  }

  private upgrade(request: Request, url: URL): Response {
    if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'expected websocket' }, 426)
    const { 0: client, 1: server } = new WebSocketPair()
    const role = url.searchParams.get('role') as Role
    const token = url.searchParams.get('token') ?? ''

    let att: Att | null = null
    let reject: [number, string] | null = null
    if (role === 'player') {
      const p = Object.values(this.s.players).find((x) => x.token === token)
      if (p) att = { role, id: p.id }
      else reject = [4001, '找不到玩家，請重新加入']
    } else if (role === 'vip') {
      const v = Object.values(this.s.vips).find((x) => x.token === token)
      if (v) att = { role, id: v.id }
      else reject = [4001, '連結已失效，請向主持人索取新的 QR Code']
    } else if (role === 'admin') {
      const pw = this.env.ADMIN_PASSWORD
      if (pw && token === pw) att = { role, id: 'admin' }
      else reject = [4003, pw ? '密碼錯誤' : '伺服器尚未設定 ADMIN_PASSWORD']
    } else if (role === 'screen') {
      att = { role, id: 'screen' }
    } else {
      reject = [4000, '未知的角色']
    }

    if (!att) {
      // 先接受再關閉，前端才收得到關閉代碼
      server.accept()
      server.close(reject![0], reject![1])
      return new Response(null, { status: 101, webSocket: client })
    }

    if (att.role === 'vip') {
      // 同一位指定人物只允許一支手機
      for (const old of this.ctx.getWebSockets(`v:${att.id}`)) old.close(4009, '已在其他裝置登入')
    }
    const tags: string[] = [att.role]
    if (att.role === 'player') tags.push(`p:${att.id}`)
    if (att.role === 'vip') tags.push(`v:${att.id}`)
    this.ctx.acceptWebSocket(server, tags)
    server.serializeAttachment(att)
    this.sendState(server, att)
    if (att.role !== 'screen') this.broadcastAdmins()
    return new Response(null, { status: 101, webSocket: client })
  }

  // ---------- WebSocket ----------

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== 'string') return
    const att = ws.deserializeAttachment() as Att | null
    if (!att) return
    let msg: ClientMsg
    try {
      msg = JSON.parse(raw)
    } catch {
      return
    }
    switch (msg.t) {
      case 'answer':
        return this.onAnswer(ws, att, msg.choice)
      case 'react':
        return this.onReact(att, msg.emoji)
      case 'admin':
        if (att.role !== 'admin') return
        return this.onAdmin(ws, msg)
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    try {
      ws.close(code, reason)
    } catch {}
    const att = ws.deserializeAttachment() as Att | null
    if (att && att.role !== 'screen') this.broadcastAdmins()
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    const att = ws.deserializeAttachment() as Att | null
    if (att && att.role !== 'screen') this.broadcastAdmins()
  }

  private onAnswer(ws: WebSocket, att: Att, choice: 'A' | 'B'): void {
    if (att.role !== 'player' && att.role !== 'vip') return
    const r = E.answer(this.s, { kind: att.role, id: att.id }, choice, Date.now())
    if (!r.ok) {
      this.send(ws, { t: 'error', message: r.error })
      this.sendState(ws, att)
      return
    }
    if (r.closed) {
      this.commit()
      return
    }
    this.persist()
    this.sendState(ws, att)
    const vipAnswered = Object.keys(this.s.vipAnswers[this.s.qIndex] ?? {})
    const progress = JSON.stringify({ t: 'progress', answeredCount: E.answeredCount(this.s), vipAnswered } satisfies ServerMsg)
    for (const other of this.ctx.getWebSockets()) this.sendRaw(other, progress)
  }

  private onReact(att: Att, emoji: string): void {
    if (!this.s.settings.reactions || !(EMOJIS as readonly string[]).includes(emoji)) return
    let name = ''
    let vip = false
    if (att.role === 'player') {
      const p = this.s.players[att.id]
      if (!p || p.muted) return
      // 作答時段不開放，避免干擾；其他時候大家都能送
      if (['prepare', 'answering', 'judging'].includes(this.s.phase)) return
      name = p.name
    } else if (att.role === 'vip') {
      const v = this.s.vips[att.id]
      if (!v) return
      name = v.name
      vip = true
    } else {
      return
    }
    const now = Date.now()
    const log = (this.reactLog.get(att.id) ?? []).filter((t) => now - t < REACT_WINDOW_MS)
    if (log.length >= REACT_LIMIT) return
    log.push(now)
    this.reactLog.set(att.id, log)
    const out = JSON.stringify({ t: 'react', emoji, name, vip } satisfies ServerMsg)
    for (const ws of this.ctx.getWebSockets('screen')) this.sendRaw(ws, out)
  }

  private onAdmin(ws: WebSocket, a: AdminAction): void {
    const s = this.s
    const now = Date.now()
    let r: E.StepResult = { ok: true }
    let all = false
    switch (a.action) {
      case 'start':
        if (s.phase !== 'lobby') r = { ok: false, error: '遊戲已經開始' }
        else r = E.advance(s, now)
        break
      case 'next':
        r = s.phase === 'lobby' ? { ok: false, error: '請按「開始遊戲」' } : E.advance(s, now)
        break
      case 'beginRound':
        r = E.beginRound(s, now)
        break
      case 'pickVip':
        r = E.hostPick(s, a.choice, now)
        break
      case 'undo':
        r = E.undo(s)
        break
      case 'skip':
        r = E.skip(s)
        break
      case 'end':
        E.finish(s)
        break
      case 'pause':
        r = E.pause(s, now)
        break
      case 'resume':
        r = E.resume(s, now)
        break
      case 'reset': {
        E.resetGame(s)
        this.reactLog.clear()
        for (const p of this.ctx.getWebSockets('player')) p.close(4001, '遊戲已重置，請重新加入')
        break
      }
      case 'mute': {
        const p = s.players[a.playerId]
        if (p) p.muted = !!a.muted
        else r = { ok: false, error: '找不到玩家' }
        break
      }
      case 'kick': {
        if (!s.players[a.playerId]) {
          r = { ok: false, error: '找不到玩家' }
          break
        }
        delete s.players[a.playerId]
        for (const p of this.ctx.getWebSockets(`p:${a.playerId}`)) p.close(4001, '你已被主持人移出遊戲')
        break
      }
      case 'settings': {
        const st = a.settings ?? {}
        const int = (v: unknown, d: number) => (Number.isFinite(Number(v)) ? Math.max(0, Math.round(Number(v))) : d)
        if (st.prizeCount !== undefined) s.settings.prizeCount = Math.min(200, Math.max(1, int(st.prizeCount, s.settings.prizeCount)))
        if (st.reactions !== undefined) s.settings.reactions = !!st.reactions
        if (st.volume !== undefined) s.settings.volume = Math.min(100, int(st.volume, s.settings.volume))
        if (st.bgm !== undefined) s.settings.bgm = !!st.bgm
        if (st.sfx !== undefined) s.settings.sfx = !!st.sfx
        if (st.revealSeconds !== undefined) s.settings.revealSeconds = Math.min(60, Math.max(3, int(st.revealSeconds, s.settings.revealSeconds)))
        if (st.introSeconds !== undefined) s.settings.introSeconds = Math.min(60, Math.max(3, int(st.introSeconds, s.settings.introSeconds)))
        if (st.autoAdvance !== undefined) s.settings.autoAdvance = !!st.autoAdvance
        E.rescheduleAuto(s, now)
        break
      }
      case 'saveBank': {
        if (s.phase !== 'lobby' && s.phase !== 'finished') {
          r = { ok: false, error: '只能在大廳或結算時修改題庫' }
          break
        }
        const err = E.validateBank(a.bank, s.vips)
        if (err) {
          r = { ok: false, error: err }
          break
        }
        s.bank = { rounds: a.bank.rounds, questions: a.bank.questions }
        all = true
        break
      }
      case 'saveVips': {
        const next: Record<string, Vip> = {}
        for (const v of a.vips ?? []) {
          const name = String(v.name ?? '').trim()
          if (!name) continue
          const id = v.id && (s.vips[v.id] || /^[a-z][a-z0-9]{1,19}$/.test(v.id)) ? v.id : E.randomId(6)
          next[id] = { id, name, token: s.vips[id]?.token ?? E.randomId(24), photo: v.photo === null ? null : v.photo && E.isImageUrl(v.photo) ? v.photo : s.vips[id]?.photo ?? null }
        }
        const used = s.bank.questions.find((q) => q.type === 'C' && q.vipId && !next[q.vipId])
        if (used) {
          r = { ok: false, error: `題目「${used.text}」還在使用要刪除的指定人物` }
          break
        }
        for (const id of Object.keys(s.vips)) {
          if (!next[id]) for (const v of this.ctx.getWebSockets(`v:${id}`)) v.close(4001, '你已不是指定人物')
        }
        s.vips = next
        all = true
        break
      }
      case 'regenVipToken': {
        const v = s.vips[a.vipId]
        if (!v) {
          r = { ok: false, error: '找不到指定人物' }
          break
        }
        v.token = E.randomId(24)
        for (const old of this.ctx.getWebSockets(`v:${v.id}`)) old.close(4001, '連結已更新，請掃描新的 QR Code')
        all = true
        break
      }
    }
    if (!r.ok) {
      this.send(ws, { t: 'error', message: r.error })
      return
    }
    this.commit(all)
    if (a.action === 'saveBank' || a.action === 'saveVips') {
      this.ctx.waitUntil(this.cleanupImages().catch((e) => console.error('cleanup failed', e)))
    }
  }

  // ---------- 傳送 ----------

  private online() {
    const players = new Set<string>()
    const vips = new Set<string>()
    let screens = 0
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as Att | null
      if (!att) continue
      if (att.role === 'player') players.add(att.id)
      else if (att.role === 'vip') vips.add(att.id)
      else if (att.role === 'screen') screens++
    }
    return { players, vips, screens }
  }

  private buildMessage(att: Att, pub: PubBundle, adminJson: () => string): string {
    if (att.role === 'player') return `{"t":"state","pub":${pub.lite},"me":${JSON.stringify(playerMe(this.s, att.id, pub.ranks))}}`
    if (att.role === 'vip') return `{"t":"state","pub":${pub.lite},"me":${JSON.stringify(vipMe(this.s, att.id))}}`
    if (att.role === 'admin') return `{"t":"state","pub":${pub.full},"admin":${adminJson()}}`
    return `{"t":"state","pub":${pub.full}}`
  }

  /** 手機不需要完整玩家名單，只有投影幕與主持人需要；排名每次廣播只算一次 */
  private pubJsons(): PubBundle {
    const rank = E.ranking(this.s)
    const pub = publicState(this.s, Date.now(), rank)
    const full = JSON.stringify(pub)
    const lite = JSON.stringify({ ...pub, players: [] })
    return { full, lite, ranks: rankMap(rank) }
  }

  private broadcastSoon(): void {
    if (this.broadcastTimer) return
    this.broadcastTimer = setTimeout(() => {
      this.broadcastTimer = null
      this.broadcast()
    }, 300)
  }

  private broadcast(): void {
    if (this.broadcastTimer) {
      clearTimeout(this.broadcastTimer)
      this.broadcastTimer = null
    }
    const pub = this.pubJsons()
    let adminCache: string | null = null
    const adminJson = () => (adminCache ??= JSON.stringify(adminExtra(this.s, this.online(), pub.ranks)))
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as Att | null
      if (att) this.sendRaw(ws, this.buildMessage(att, pub, adminJson))
    }
  }

  /** 連線狀態變化（上線、離線）只需要通知主持人；合併在 0.5 秒內一次送出 */
  private broadcastAdmins(): void {
    if (this.adminTimer) return
    this.adminTimer = setTimeout(() => {
      this.adminTimer = null
      this.sendAdmins()
    }, 500)
  }

  private sendAdmins(): void {
    const admins = this.ctx.getWebSockets('admin')
    if (!admins.length) return
    const pub = this.pubJsons()
    const pubJson = pub.full
    const adminJson = JSON.stringify(adminExtra(this.s, this.online(), pub.ranks))
    for (const ws of admins) this.sendRaw(ws, `{"t":"state","pub":${pubJson},"admin":${adminJson}}`)
  }

  private sendState(ws: WebSocket, att: Att): void {
    const pub = this.pubJsons()
    this.sendRaw(ws, this.buildMessage(att, pub, () => JSON.stringify(adminExtra(this.s, this.online(), pub.ranks))))
  }

  private send(ws: WebSocket, msg: ServerMsg): void {
    this.sendRaw(ws, JSON.stringify(msg))
  }

  private sendRaw(ws: WebSocket, data: string): void {
    try {
      ws.send(data)
    } catch {
      // 連線已關閉，忽略
    }
  }
}
