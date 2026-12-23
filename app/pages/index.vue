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
</script>

<template>
  <div v-if="!token" class="flex min-h-dvh flex-col items-center justify-center gap-8 bg-festive px-6">
    <div class="text-center">
      <div class="mb-3 text-7xl animate-glow">🎯</div>
      <h1 class="text-4xl font-black text-gold text-shadow-gold">殘酷二選一</h1>
      <p class="mt-2 text-white/60">選錯就淘汰，撐到最後的人上台！</p>
    </div>
    <form class="flex w-full max-w-sm flex-col gap-3" @submit.prevent="join">
      <input
        v-model="name" maxlength="12" placeholder="輸入你的暱稱" autocomplete="off" enterkeyhint="go"
        class="rounded-2xl border-2 border-white/15 bg-white/5 px-5 py-4 text-center text-xl outline-none focus:border-gold"
      >
      <button
        type="submit" :disabled="joining || !name.trim()"
        class="rounded-2xl bg-gold py-4 text-xl font-black text-ink transition active:scale-95 disabled:opacity-40"
      >{{ joining ? '加入中…' : '加入遊戲' }}</button>
      <p v-if="joinError" class="animate-shake text-center text-ember">{{ joinError }}</p>
    </form>
  </div>

  <template v-else>
    <PlayView v-if="conn.pub.value && conn.me.value" :conn="conn" />
    <div v-else class="grid min-h-dvh place-items-center bg-festive text-white/60">連線中…</div>
    <ConnectionToast :conn="conn" />
  </template>
</template>
