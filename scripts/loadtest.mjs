// 壓力測試：模擬 N 位玩家 + 1 位指定人物 + 1 個投影幕，自動跑完整場遊戲。
// 用法：node scripts/loadtest.mjs [網址] [人數]
//   ADMIN_PASSWORD=admin node scripts/loadtest.mjs http://localhost:8787 80
// ⚠ 會重置遊戲（清空玩家），請勿在正式活動進行中執行。

const BASE = (process.argv[2] ?? 'http://localhost:8787').replace(/\/$/, '')
const N = Number(process.argv[3] ?? 80)
const PW = process.env.ADMIN_PASSWORD ?? 'admin'
const WS_BASE = BASE.replace(/^http/, 'ws')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const stats = { msgs: 0, bytes: 0, errors: [], reconnects: 0, answerLatency: [] }

function open(params, onMsg) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS_BASE}/ws?${new URLSearchParams(params)}`)
    ws.onopen = () => resolve(ws)
    ws.onerror = (e) => reject(e)
    ws.onmessage = (ev) => {
      if (ev.data === 'pong') return
      stats.msgs++
      stats.bytes += ev.data.length
      const m = JSON.parse(ev.data)
      if (m.t === 'error') stats.errors.push(m.message)
      onMsg(m, ws)
    }
  })
}

const t0 = Date.now()
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a)

// 1. 主持人連線並重置
let adminState = null
let resolveFinished
const finished = new Promise((r) => (resolveFinished = r))
let lastHandled = ''
let started = false
const admin = await open({ role: 'admin', token: PW }, (m, ws) => {
  if (m.t !== 'state') return
  adminState = m
  const { phase, question } = m.pub
  const key = `${phase}:${question?.index ?? m.admin?.currentQuestion?.id}`
  if (key === lastHandled) return
  lastHandled = key
  const act = (action, extra = {}) => ws.send(JSON.stringify({ t: 'admin', action, ...extra }))
  if (phase === 'round_intro') {
    log('關卡轉場：', m.pub.round?.title)
    setTimeout(() => act('beginRound'), 300)
  } else if (phase === 'reveal') {
    const r = m.pub.result
    log(`第 ${question.index + 1} 題公布：${r.outcome}，A ${r.counts.A}・B ${r.counts.B}・未答 ${r.counts.none}，得分 ${r.scorerCount} 人`)
    setTimeout(() => act('next'), 500)
  } else if (phase === 'judging') {
    log('指定人物未作答，主持人代選 A')
    act('pickVip', { choice: 'A' })
  } else if (phase === 'finished' && started) {
    resolveFinished(m.pub.summary)
  }
})
admin.send(JSON.stringify({ t: 'admin', action: 'reset' }))
admin.send(JSON.stringify({ t: 'admin', action: 'settings', settings: { autoAdvance: false } }))
await sleep(500)
const vipToken = adminState.admin.vips[0]?.token

// 2. 投影幕
let screenMsgs = 0
await open({ role: 'screen' }, () => screenMsgs++)

// 3. 玩家加入
log(`加入 ${N} 位玩家…`)
const joinStart = Date.now()
const players = await Promise.all(
  Array.from({ length: N }, async (_, i) => {
    const res = await fetch(`${BASE}/api/join`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: `玩家${i + 1}` }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error)
    return { ...data, ws: null, answeredQ: -1 }
  }),
)
log(`加入完成，耗時 ${Date.now() - joinStart}ms`)

function connectPlayer(p) {
  // 每條連線各自記錄，重連後若伺服器顯示還沒作答就再答一次（和真實手機的行為一樣）
  let answeredQ = -1
  return open({ role: 'player', token: p.token }, (m, ws) => {
    if (m.t !== 'state') return
    const { phase, question } = m.pub
    if (phase === 'answering' && question && !m.me.answered && answeredQ !== question.index) {
      answeredQ = question.index
      const delay = 200 + Math.random() * 2500
      setTimeout(() => {
        if (ws.readyState !== 1) return
        const choice = Math.random() < 0.65 ? 'A' : 'B'
        ws.send(JSON.stringify({ t: 'answer', choice }))
        stats.answerLatency.push(delay)
      }, delay)
    }
  }).then((ws) => (p.ws = ws))
}
await Promise.all(players.map(connectPlayer))
log(`${N} 條玩家連線建立完成`)

// 4. 指定人物
if (vipToken) {
  let vipQ = -1
  await open({ role: 'vip', token: vipToken }, (m, ws) => {
    if (m.t !== 'state') return
    const { phase, question } = m.pub
    if (phase === 'answering' && question && !m.me.answered && vipQ !== question.index) {
      vipQ = question.index
      setTimeout(() => ws.send(JSON.stringify({ t: 'answer', choice: 'A' })), 800)
      
    }
  })
}

// 5. 每 3 秒隨機讓 10% 玩家斷線重連，模擬手機鎖屏
const chaos = setInterval(() => {
  for (const p of players) {
    if (Math.random() < 0.1 && p.ws) {
      p.ws.close()
      p.ws = null
      stats.reconnects++
      setTimeout(() => connectPlayer(p).catch((e) => stats.errors.push(String(e))), 300 + Math.random() * 1500)
    }
  }
}, 3000)

// 大家狂送表情（作答時段會被伺服器擋下）
const spam = setInterval(() => {
  for (const p of players) p.ws?.readyState === 1 && p.ws.send(JSON.stringify({ t: 'react', emoji: '🔥' }))
}, 250)

// 6. 開始
log('開始遊戲')
started = true
admin.send(JSON.stringify({ t: 'admin', action: 'start' }))
const summary = await Promise.race([finished, sleep(600_000).then(() => null)])
clearInterval(chaos)
clearInterval(spam)

if (!summary) {
  console.error('❌ 10 分鐘內沒有跑完')
  process.exit(1)
}
log('🏁 結算：前', summary.winners.length, '名', summary.winners.slice(0, 3).map((w) => `${w.name} ${w.score} 分`).join('、'))
const unexpected = stats.errors.filter((e) => !['已經作答過了', '現在不能作答', '時間到了', '目前不在關卡轉場', '請按「開始遊戲」'].includes(e))
console.log({
  玩家: N,
  收到訊息: stats.msgs,
  收到資料量KB: Math.round(stats.bytes / 1024),
  投影幕收到訊息: screenMsgs,
  模擬斷線重連: stats.reconnects,
  非預期錯誤: unexpected.length ? unexpected.slice(0, 10) : '無',
})
process.exit(unexpected.length ? 1 : 0)
