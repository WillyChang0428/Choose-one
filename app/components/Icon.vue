<script setup lang="ts">
// 線條圖示（取代 emoji 裝飾）
const props = defineProps<{ name: 'crown' | 'lock' | 'check' | 'eye' | 'heart-broken' | 'trophy' | 'star' | 'bolt' | 'arrow-down' | 'volume' | 'mute'; size?: number; stroke?: number }>()
const paths: Record<string, string> = {
  crown: 'M3 18h18M5 18l-2-10 5 4 4-7 4 7 5-4-2 10',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  check: 'M5 12l5 5L20 7',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  'heart-broken': 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8zM12 5.7l-2 4 3 2-2 4',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3',
  star: 'M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 14.4 7.2 17l.9-5.4L4.2 7.7l5.4-.8z',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  'arrow-down': 'M12 5v14M5 12l7 7 7-7',
  volume: 'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14',
  mute: 'M11 5L6 9H2v6h4l5 4zM23 9l-6 6M17 9l6 6',
}
</script>

<template>
  <svg
    :width="props.size ?? 24" :height="props.size ?? 24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    :stroke-width="props.stroke ?? 2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
  ><path :d="paths[props.name]" /></svg>
</template>
