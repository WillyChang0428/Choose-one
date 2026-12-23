<script setup lang="ts">
// 指定人物：掃專屬 QR Code 進來，網址帶 token，不用輸入暱稱。
const route = useRoute()
const token = String(route.params.token ?? '')
const conn = useGame(() => (token ? { role: 'vip', token } : null))
</script>

<template>
  <div v-if="conn.fatal.value" class="grid min-h-dvh place-items-center bg-festive px-6 text-center">
    <div>
      <div class="mb-4 text-6xl">🔒</div>
      <p class="text-xl">{{ conn.fatal.value.reason || '無法連線' }}</p>
      <button v-if="conn.fatal.value.code === 4009" class="mt-6 rounded-xl bg-gold px-6 py-3 font-bold text-ink" @click="conn.restart()">
        在這支手機繼續
      </button>
    </div>
  </div>
  <template v-else>
    <PlayView v-if="conn.pub.value && conn.me.value" :conn="conn" />
    <div v-else class="grid min-h-dvh place-items-center bg-festive text-white/60">連線中…</div>
    <ConnectionToast :conn="conn" />
  </template>
</template>
