import tailwindcss from '@tailwindcss/vite'

// 純前端（SPA）模式：`nuxt generate` 產出的靜態檔案由 Cloudflare Worker 的 assets 提供，
// /api 與 /ws 交給 Worker 與 Durable Object 處理（見 wrangler.jsonc）。
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  ssr: false,
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'zh-Hant' },
      title: '殘酷二選一',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover' },
        { name: 'theme-color', content: '#F8ECBA' },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Anton&family=Noto+Sans+TC:wght@400;500;700;900&display=swap' },
      ],
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
  nitro: {
    // 固定輸出純靜態檔案。否則在 Cloudflare 的打包環境中，Nitro 會自動改用 cloudflare 模式，
    // 產生自己的部署設定，蓋掉 wrangler.jsonc（Worker 入口與 Durable Object 就會失效）。
    preset: 'static',
    // 開發時把 API 轉給 `wrangler dev`（port 8787）。
    // Nuxt 開發伺服器不會轉送 WebSocket，所以開發時前端直接連 8787（見 useGame.ts）。
    devProxy: {
      '/api': { target: 'http://localhost:8787/api', changeOrigin: true },
      '/img': { target: 'http://localhost:8787/img', changeOrigin: true },
    },
  },
})
