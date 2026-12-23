// 投影幕專用的內建音樂與音效：全部用 Web Audio 即時合成，不需要音樂檔，也沒有版權問題。
// 手機不會載入這個檔案（手機完全沒有聲音）。

export type BgmTrack = 'lobby' | 'tension' | 'finale' | null

// 五聲音階（宮商角徵羽），帶一點過年味
const NOTE: Record<string, number> = {}
;(() => {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
  for (let oct = 1; oct <= 7; oct++) {
    names.forEach((n, i) => (NOTE[`${n}${oct}`] = 440 * 2 ** ((oct - 4) + (i - 9) / 12)))
  }
})()

interface Pattern {
  bpm: number
  steps: number // 每小節 16 分音符數 × 小節數
  lead?: (string | null)[]
  bass?: (string | null)[]
  hat?: number[] // 有 hi-hat 的步
  kick?: number[]
  leadWave?: OscillatorType
  leadGain?: number
}

const _ = null
const PATTERNS: Record<Exclude<BgmTrack, null>, Pattern> = {
  // 大廳：輕快的五聲音階旋律
  lobby: {
    bpm: 112, steps: 32, leadWave: 'triangle', leadGain: 0.16,
    lead: ['D5', _, 'E5', _, 'F#5', _, 'A5', _, 'B5', _, 'A5', 'F#5', 'E5', _, 'D5', _,
           'E5', _, 'F#5', _, 'A5', _, 'F#5', 'E5', 'D5', _, 'B4', _, 'D5', _, _, _],
    bass: ['D3', _, _, _, 'A2', _, _, _, 'B2', _, _, _, 'F#2', _, _, _,
           'G2', _, _, _, 'D3', _, _, _, 'A2', _, _, _, 'D3', _, _, _],
    hat: [2, 6, 10, 14, 18, 22, 26, 30],
    kick: [0, 8, 16, 24],
  },
  // 作答中：低音持續推進的緊張感
  tension: {
    bpm: 138, steps: 16, leadWave: 'square', leadGain: 0.05,
    lead: [_, _, _, _, _, _, _, _, _, _, _, _, 'A4', _, 'G#4', _],
    bass: ['A1', 'A2', 'A1', 'A2', 'A1', 'A2', 'A1', 'A2', 'F1', 'F2', 'F1', 'F2', 'G1', 'G2', 'G#1', 'G#2'],
    hat: [0, 2, 4, 6, 8, 10, 12, 14],
    kick: [0, 4, 8, 12],
  },
  // 結算：熱鬧的大調琶音
  finale: {
    bpm: 126, steps: 32, leadWave: 'sawtooth', leadGain: 0.07,
    lead: ['C5', 'E5', 'G5', 'C6', 'G5', 'E5', 'C5', 'E5', 'F5', 'A5', 'C6', 'F6', 'C6', 'A5', 'F5', 'A5',
           'G5', 'B5', 'D6', 'G6', 'D6', 'B5', 'G5', 'B5', 'C6', _, 'G5', _, 'C6', _, _, _],
    bass: ['C3', _, 'C3', _, 'C3', _, 'C3', _, 'F2', _, 'F2', _, 'F2', _, 'F2', _,
           'G2', _, 'G2', _, 'G2', _, 'G2', _, 'C3', _, _, _, 'C3', _, _, _],
    hat: [2, 6, 10, 14, 18, 22, 26, 30],
    kick: [0, 4, 8, 12, 16, 20, 24, 28],
  },
}

export function useScreenSound() {
  const ready = ref(false)
  let ctx: AudioContext | null = null
  let master: GainNode
  let bgmBus: GainNode
  let sfxBus: GainNode
  let noise: AudioBuffer
  let track: BgmTrack = null
  let step = 0
  let nextTime = 0
  let timer: ReturnType<typeof setInterval> | undefined
  let rollTimer: ReturnType<typeof setInterval> | undefined

  const settings = reactive({ volume: 70, bgm: true, sfx: true })

  function enable() {
    if (ctx) {
      void ctx.resume()
      return
    }
    ctx = new AudioContext()
    master = ctx.createGain()
    bgmBus = ctx.createGain()
    sfxBus = ctx.createGain()
    bgmBus.connect(master)
    sfxBus.connect(master)
    master.connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    applySettings()
    timer = setInterval(schedule, 25)
    ready.value = true
  }

  function applySettings() {
    if (!ctx) return
    const t = ctx.currentTime
    master.gain.setTargetAtTime((settings.volume / 100) ** 1.5, t, 0.05)
    bgmBus.gain.setTargetAtTime(settings.bgm ? 0.6 : 0, t, 0.1)
    sfxBus.gain.setTargetAtTime(settings.sfx ? 1 : 0, t, 0.05)
  }
  function setSettings(s: { volume: number; bgm: boolean; sfx: boolean }) {
    Object.assign(settings, s)
    applySettings()
  }

  // ---------- 基本音色 ----------

  function tone(freq: number, at: number, dur: number, opts: { type?: OscillatorType; gain?: number; bus?: AudioNode; attack?: number; slideTo?: number } = {}) {
    if (!ctx) return
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = opts.type ?? 'sine'
    osc.frequency.setValueAtTime(freq, at)
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, at + dur)
    const peak = opts.gain ?? 0.3
    const atk = opts.attack ?? 0.005
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(peak, at + atk)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    osc.connect(g).connect(opts.bus ?? sfxBus)
    osc.start(at)
    osc.stop(at + dur + 0.05)
  }

  function noiseHit(at: number, dur: number, opts: { gain?: number; freq?: number; type?: BiquadFilterType; bus?: AudioNode } = {}) {
    if (!ctx) return
    const src = ctx.createBufferSource()
    src.buffer = noise
    const f = ctx.createBiquadFilter()
    f.type = opts.type ?? 'highpass'
    f.frequency.value = opts.freq ?? 7000
    const g = ctx.createGain()
    g.gain.setValueAtTime(opts.gain ?? 0.1, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    src.connect(f).connect(g).connect(opts.bus ?? sfxBus)
    src.start(at, Math.random() * 0.5)
    src.stop(at + dur + 0.05)
  }

  // ---------- 背景音樂（步進編曲器） ----------

  function schedule() {
    if (!ctx || !track) return
    const p = PATTERNS[track]
    const stepDur = 60 / p.bpm / 4
    while (nextTime < ctx.currentTime + 0.12) {
      const s = step % p.steps
      const lead = p.lead?.[s]
      if (lead) tone(NOTE[lead]!, nextTime, stepDur * 1.8, { type: p.leadWave, gain: p.leadGain, bus: bgmBus, attack: 0.01 })
      const bass = p.bass?.[s]
      if (bass) tone(NOTE[bass]!, nextTime, stepDur * 1.6, { type: 'triangle', gain: 0.22, bus: bgmBus })
      if (p.hat?.includes(s)) noiseHit(nextTime, 0.04, { gain: 0.05, bus: bgmBus })
      if (p.kick?.includes(s)) tone(120, nextTime, 0.18, { gain: 0.35, slideTo: 40, bus: bgmBus })
      nextTime += stepDur
      step++
    }
  }

  function playBgm(next: BgmTrack) {
    if (next === track) return
    track = next
    step = 0
    if (ctx) nextTime = ctx.currentTime + 0.05
  }

  // ---------- 音效 ----------

  const now = () => (ctx ? ctx.currentTime + 0.01 : 0)

  /** 倒數滴答（最後一秒音高較高） */
  function tick(last = false) {
    const t = now()
    tone(last ? 1760 : 1320, t, 0.08, { type: 'square', gain: 0.12 })
  }

  /** 準備階段的 3、2、1 */
  function beep(high = false) {
    tone(high ? 988 : 659, now(), 0.15, { type: 'triangle', gain: 0.25 })
  }

  /** 關卡轉場：鑼聲加上升琶音 */
  function stinger() {
    const t = now()
    ;['D5', 'F#5', 'A5', 'D6'].forEach((n, i) => tone(NOTE[n]!, t + i * 0.08, 0.35, { type: 'triangle', gain: 0.2 }))
    gong(t + 0.35)
  }

  function gong(at = now()) {
    tone(110, at, 3.2, { gain: 0.35, attack: 0.01 })
    tone(113.5, at, 2.8, { gain: 0.2, attack: 0.01 })
    tone(220 * 1.48, at, 1.6, { gain: 0.08, attack: 0.01 })
    noiseHit(at, 0.4, { gain: 0.08, freq: 1500, type: 'bandpass' })
  }

  /** 公布前的打鼓聲，持續 ms 毫秒、越來越大聲 */
  function drumroll(ms: number) {
    stopRoll()
    if (!ctx) return
    const start = ctx.currentTime
    rollTimer = setInterval(() => {
      if (!ctx) return
      const p = Math.min(1, (ctx.currentTime - start) / (ms / 1000))
      noiseHit(ctx.currentTime, 0.06, { gain: 0.05 + 0.15 * p, freq: 2500, type: 'bandpass' })
      if (p >= 1) stopRoll()
    }, 45)
  }
  function stopRoll() {
    clearInterval(rollTimer)
    rollTimer = undefined
  }

  /** 揭曉：鐘聲 */
  function ding() {
    stopRoll()
    const t = now()
    tone(1046.5, t, 1.6, { gain: 0.3 })
    tone(1568, t, 1.2, { gain: 0.12 })
    tone(2093, t, 0.8, { gain: 0.06 })
    noiseHit(t, 0.3, { gain: 0.06, freq: 6000 })
  }

  /** 有人加入：輕快的「啵」 */
  function pop() {
    tone(660, now(), 0.12, { gain: 0.12, slideTo: 990 })
  }

  /** 結算：號角 */
  function fanfare() {
    const t = now()
    const seq: [string, number, number][] = [['C5', 0, 0.18], ['C5', 0.2, 0.18], ['C5', 0.4, 0.18], ['G5', 0.6, 0.6], ['E5', 1.25, 0.25], ['G5', 1.5, 0.25], ['C6', 1.75, 1.2]]
    for (const [n, at, d] of seq) {
      tone(NOTE[n]!, t + at, d, { type: 'sawtooth', gain: 0.12, attack: 0.02 })
      tone(NOTE[n]! / 2, t + at, d, { type: 'triangle', gain: 0.15, attack: 0.02 })
    }
    gong(t + 1.75)
  }

  onBeforeUnmount(() => {
    clearInterval(timer)
    stopRoll()
    void ctx?.close()
  })

  return { ready, enable, setSettings, playBgm, tick, beep, stinger, gong, drumroll, ding, pop, fanfare }
}
