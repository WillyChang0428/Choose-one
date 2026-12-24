<script setup lang="ts">
// 圖片欄位：選檔 → 瀏覽器壓縮 → 上傳 → 回傳網址
const props = defineProps<{ modelValue?: string | null; adminKey: string; label: string; maxSide?: number; size?: 'sm' | 'md' }>()
const emit = defineEmits<{ 'update:modelValue': [url: string | null] }>()

const busy = ref(false)
const error = ref('')
const input = ref<HTMLInputElement | null>(null)

async function onFile(ev: Event) {
  const file = (ev.target as HTMLInputElement).files?.[0]
  ;(ev.target as HTMLInputElement).value = ''
  if (!file) return
  busy.value = true
  error.value = ''
  try {
    const blob = await compressImage(file, props.maxSide ?? 1280)
    emit('update:modelValue', await uploadImage(blob, props.adminKey))
  } catch (e) {
    error.value = e instanceof Error ? e.message : '上傳失敗'
  } finally {
    busy.value = false
  }
}
const box = computed(() => (props.size === 'sm' ? 'size-16' : 'size-24'))
</script>

<template>
  <div class="flex items-center gap-3">
    <div class="grid shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-ink/25 bg-white/50" :class="box">
      <img v-if="modelValue" :src="modelValue" :alt="label" class="size-full object-cover">
      <span v-else class="px-1 text-center text-[11px] leading-tight text-ink-3">{{ busy ? '上傳中…' : '無圖片' }}</span>
    </div>
    <div class="flex flex-col items-start gap-1">
      <span class="text-xs text-ink-3">{{ label }}</span>
      <div class="flex gap-1.5">
        <button type="button" class="btn-sm" :disabled="busy" @click="input?.click()">{{ busy ? '上傳中…' : modelValue ? '更換' : '上傳' }}</button>
        <button v-if="modelValue" type="button" class="btn-sm !text-opt-a-deep" :disabled="busy" @click="emit('update:modelValue', null)">移除</button>
      </div>
      <span v-if="error" class="text-xs text-opt-a-deep" role="alert">{{ error }}</span>
    </div>
    <input ref="input" type="file" accept="image/*" class="hidden" :aria-label="`${label}：選擇圖片`" @change="onFile">
  </div>
</template>

<style scoped>
@reference "~/assets/css/main.css";
.btn-sm { @apply rounded-lg border border-ink/15 bg-white/60 px-2 py-1 text-xs disabled:opacity-50; }
</style>
