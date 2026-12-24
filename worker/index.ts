// Cloudflare Worker 入口：/api/* 與 /ws 轉給唯一的遊戲房間（Durable Object），其餘由靜態檔案處理。

export { GameRoom } from './game-room'

export interface Env {
  GAME: DurableObjectNamespace
  ASSETS: Fetcher
  ADMIN_PASSWORD?: string
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/ws' || url.pathname.startsWith('/api/') || url.pathname.startsWith('/img/')) {
      const stub = env.GAME.get(env.GAME.idFromName('main'))
      return stub.fetch(request)
    }
    return env.ASSETS.fetch(request)
  },
} satisfies ExportedHandler<Env>
