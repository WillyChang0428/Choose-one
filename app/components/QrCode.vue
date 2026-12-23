<script setup lang="ts">
import QRCode from 'qrcode'

const props = defineProps<{ value: string; size?: number }>()
const src = ref('')
watchEffect(async () => {
  if (!props.value) return
  src.value = await QRCode.toDataURL(props.value, { margin: 1, width: (props.size ?? 240) * 2, errorCorrectionLevel: 'M' })
})
</script>

<template>
  <img v-if="src" :src="src" :width="size ?? 240" :height="size ?? 240" alt="QR Code" class="rounded-xl bg-white p-2">
</template>
