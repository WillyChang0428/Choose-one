// 連線到遊戲房間的 WebSocket：自動重連、心跳、伺服器時間校正。

import type { AdminExtra, ClientMsg, MeState, PublicState, ServerMsg } from '~~/shared/types'

export interface GameConn {
  pub: Ref<PublicState | null>
  me: Ref<MeState | null>
  admin: Ref<AdminExtra | null>
  status: Ref<'connecting' | 'open' | 'closed'>
  /** 伺服器拒絕連線時的原因（例如 token 失效），不會再自動重連 */
  fatal: Ref<{ code: number; reason: string } | null>
  lastError: Ref<string | null>
  /** 伺服器時間（毫秒），每 100ms 更新一次 */
  serverNow: Ref<number>
  /** 回傳是否成功送出 */
  send: (msg: ClientMsg) => boolean
  close: () => void
  /** 清除錯誤狀態並重新連線（例如換了 token） */
  restart: () => void
  onReact: (fn: (r: Extract<ServerMsg, { t: 'react' }>) => void) => void
}

const FATAL_CODES = new Set([4000, 4001, 4003, 4009])

export function useGame(params: () => Record<string, string> | null): GameConn {
  const pub = ref<PublicState | null>(null)
  const me = ref<MeState | null>(null)
  const admin = ref<AdminExtra | null>(null)
  const status = ref<'connecting' | 'open' | 'closed'>('closed')
  const fatal = ref<{ code: number; reason: string } | null>(null)
  const lastError = ref<string | null>(null)
  const serverNow = ref(Date.now())
  const reactFns: ((r: Extract<ServerMsg, { t: 'react' }>) => void)[] = []

  let ws: WebSocket | null = null
  let offset = 0
  let attempt = 0
  let stopped = false
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let pingTimer: ReturnType<typeof setInterval> | undefined
  let clockTimer: ReturnType<typeof setInterval> | undefined
  let errorTimer: ReturnType<typeof setTimeout> | undefined

  function connect() {
    const p = params()
    if (!p || stopped) return
    clearTimeout(retryTimer)
    const proto = location.protocol === 'https:' ? 'wss' : 'ws'
    const qs = new URLSearchParams(p).toString()
    // 開發時 Nuxt 不轉送 WebSocket，直接連 wrangler dev
    const host = import.meta.dev ? `${location.hostname}:8787` : location.host
    status.value = 'connecting'
    const sock = new WebSocket(`${proto}://${host}/ws?${qs}`)
    ws = sock

    sock.onopen = () => {
      attempt = 0
      status.value = 'open'
      clearInterval(pingTimer)
      pingTimer = setInterval(() => sock.readyState === WebSocket.OPEN && sock.send('ping'), 25_000)
    }
    sock.onmessage = (ev) => {
      if (ev.data === 'pong') return
      const msg = JSON.parse(ev.data) as ServerMsg
      if (msg.t === 'state') {
        offset = msg.pub.now - Date.now()
        pub.value = msg.pub
        if ('me' in msg) me.value = msg.me ?? null
        if (msg.admin) admin.value = msg.admin
      } else if (msg.t === 'progress') {
        if (pub.value) {
          pub.value.answeredCount = msg.answeredCount
          for (const v of pub.value.vips) v.answered = msg.vipAnswered.includes(v.id)
        }
      } else if (msg.t === 'react') {
        reactFns.forEach((fn) => fn(msg))
      } else if (msg.t === 'error') {
        lastError.value = msg.message
        clearTimeout(errorTimer)
        errorTimer = setTimeout(() => (lastError.value = null), 4000)
      }
    }
    sock.onclose = (ev) => {
      clearInterval(pingTimer)
      if (ws !== sock) return
      ws = null
      status.value = 'closed'
      if (FATAL_CODES.has(ev.code)) {
        fatal.value = { code: ev.code, reason: ev.reason }
        return
      }
      if (stopped) return
      // 斷線重連：0.5s、1s、2s… 最多 8 秒
      const delay = Math.min(500 * 2 ** attempt, 8000)
      attempt++
      retryTimer = setTimeout(connect, delay)
    }
  }

  function onVisible() {
    if (document.visibilityState === 'visible' && !ws && !fatal.value && !stopped) {
      attempt = 0
      connect()
    }
  }

  function send(msg: ClientMsg): boolean {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg))
      return true
    } else {
      lastError.value = '連線中斷，正在重新連線…'
      clearTimeout(errorTimer)
      errorTimer = setTimeout(() => (lastError.value = null), 3000)
      return false
    }
  }

  function close() {
    stopped = true
    clearTimeout(retryTimer)
    clearInterval(pingTimer)
    ws?.close()
    ws = null
  }

  function restart() {
    stopped = false
    fatal.value = null
    attempt = 0
    ws?.close()
    ws = null
    connect()
  }

  onMounted(() => {
    clockTimer = setInterval(() => (serverNow.value = Date.now() + offset), 100)
    document.addEventListener('visibilitychange', onVisible)
    connect()
  })
  onBeforeUnmount(() => {
    clearInterval(clockTimer)
    document.removeEventListener('visibilitychange', onVisible)
    close()
  })

  return {
    pub, me, admin, status, fatal, lastError, serverNow, send,
    close: () => close(),
    restart,
    onReact: (fn) => reactFns.push(fn),
  }
}

/** 剩餘秒數（無條件進位） */
/** 目前階段剩下的毫秒數（暫停時凍結） */
export function phaseLeftMs(conn: GameConn): number {
  const pub = conn.pub.value
  if (!pub) return 0
  if (pub.paused && pub.pausedRemaining != null) return pub.pausedRemaining
  if (!pub.phaseEndsAt) return 0
  return Math.max(0, pub.phaseEndsAt - conn.serverNow.value)
}

/** 剩餘秒數（無條件進位） */
export function useCountdown(conn: GameConn) {
  return computed(() => Math.ceil(phaseLeftMs(conn) / 1000))
}

/** 距離自動進入下一步的秒數；沒有排定時為 null */
export function useAutoLeft(conn: GameConn) {
  return computed(() => {
    const at = conn.pub.value?.autoAt
    if (!at || conn.pub.value?.paused) return null
    return Math.max(0, Math.ceil((at - conn.serverNow.value) / 1000))
  })
}

export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {}
}
