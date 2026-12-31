<script setup lang="ts">
// 玩家：輸入暱稱加入，之後用 localStorage 的 token 自動回到遊戲。
const TOKEN_KEY = 'choose-one:token'
const token = ref<string | null>(null)
const conn = useGame(() => (token.value ? { role: 'player', token: token.value } : null))

const name = ref('')
const joining = ref(false)
const joinError = ref('')

onMounted(() => {
  token.value = localStorage.getItem(TOKEN_KEY)
  if (token.value) conn.restart()
})

// token 失效（遊戲重置、被移出）時回到加入畫面
watch(conn.fatal, (f) => {
  if (f?.code === 4001) {
    localStorage.removeItem(TOKEN_KEY)
    token.value = null
    joinError.value = f.reason
  }
})

async function join() {
  if (joining.value) return
  joining.value = true
  joinError.value = ''
  try {
    const res = await fetch('/api/join', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: name.value }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error ?? '加入失敗')
    localStorage.setItem(TOKEN_KEY, data.token)
    token.value = data.token
    conn.restart()
  } catch (e) {
    joinError.value = e instanceof Error && e.message !== 'Failed to fetch' ? e.message : '連線失敗，請再試一次'
  } finally {
    joining.value = false
  }
}
const nameLen = computed(() => [...name.value.trim()].length)
</script>

<template>
  <div v-if="!token" class="relative flex min-h-dvh flex-col bg-cream px-7 pt-16 pb-10">
    <div class="absolute inset-x-6 top-5 flex justify-between" aria-hidden="true">
      <span v-for="i in 12" :key="i" class="size-2 animate-blink rounded-full bg-opt-b" :style="{ animationDelay: i % 2 ? '0.7s' : '0s' }" />
    </div>
    <div class="flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <span class="pl-[0.5em] text-[15px] font-bold tracking-[0.5em] text-opt-a-deep">2027 尾牙</span>
      <h1 class="text-[52px] leading-tight font-black text-opt-a-deep">殘酷二選一</h1>
      <p class="mt-2 leading-relaxed text-ink-2">每題二選一，答對就得分<br>第一關答越快分數越高<br>積分前 20 名有獎！</p>
    </div>
    <form class="flex flex-col gap-3.5" @submit.prevent="join">
      <label for="nick" class="text-[15px] font-bold text-ink-2">你的暱稱</label>
      <input
        id="nick" v-model="name" maxlength="12" autocomplete="off" enterkeyhint="go" placeholder="輸入暱稱"
        class="h-[60px] rounded-[18px] border-2 border-ink bg-white/45 text-center text-[22px] outline-none placeholder:text-ink-3/60 focus:border-opt-a-deep"
      >
      <span class="text-right text-[13px] text-ink-3">{{ nameLen }} / 12 字</span>
      <button
        type="submit" :disabled="joining || !name.trim()"
        class="h-[60px] rounded-[18px] bg-opt-a text-xl font-black text-white shadow-[0_6px_0_var(--color-opt-a-deep)] transition active:translate-y-1 active:shadow-[0_2px_0_var(--color-opt-a-deep)] disabled:opacity-50"
      >{{ joining ? '加入中…' : '加入遊戲' }}</button>
      <p v-if="joinError" class="animate-shake text-center font-bold text-opt-a-deep" role="alert">{{ joinError }}</p>
      <p class="mt-1.5 text-center text-[13px] leading-relaxed text-ink-3">建議使用行動網路，避免現場 WiFi 擁擠</p>
    </form>
  </div>

  <template v-else>
    <PlayView v-if="conn.pub.value && conn.me.value" :conn="conn" />
    <div v-else class="grid min-h-dvh place-items-center bg-cream text-ink-3">連線中…</div>
    <ConnectionToast :conn="conn" />
  </template>
</template>
