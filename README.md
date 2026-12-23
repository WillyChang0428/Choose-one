# 殘酷二選一（Choose-one）

尾牙用的即時二選一淘汰遊戲。玩家用手機掃 QR Code 加入，選錯就淘汰，存活到最後的人進入實體活動。完整規則見 [SPEC.md](./SPEC.md)。

| 網址 | 用途 |
|---|---|
| `/` | 玩家（手機） |
| `/screen` | 投影幕（16:9） |
| `/admin` | 主持人控制台（需要密碼） |
| `/vip/<token>` | 指定人物專屬連結（在控制台的「指定人物」分頁取得 QR Code） |

## 技術架構

- **前端**：Nuxt 4（純前端模式）+ Tailwind CSS 4
- **後端**：Cloudflare Worker + 一個 Durable Object（`GameRoom`），用 WebSocket 休眠 API 管理所有連線
- **遊戲規則**：`shared/engine.ts`，純 TypeScript，有單元測試

```
app/            Nuxt 前端（pages、components、composables）
shared/         前後端共用：型別、遊戲規則引擎、畫面資料、預設題庫
worker/         Cloudflare Worker 入口與 Durable Object
tests/          單元測試（vitest）
scripts/        壓力測試
```

## 本機開發

需要 Node.js 22 以上。

```bash
npm install
```

```bash
cp .dev.vars.example .dev.vars
```

```bash
npm run dev
```

開啟 <http://localhost:3000>（Nuxt 開發伺服器，會把 `/api` 與 `/ws` 轉給 port 8787 的 `wrangler dev`）。本機的主持人密碼是 `.dev.vars` 裡的 `admin`。

用手機實測時，手機和電腦要在同一個網路，改連 `http://<電腦 IP>:3000`。

### 測試

```bash
npm test
```

```bash
npm run typecheck
```

壓力測試（模擬 80 位玩家、1 位指定人物、隨機斷線重連，跑完整場遊戲）。**會重置遊戲**，不要在正式活動中執行：

```bash
npm run preview
```

```bash
ADMIN_PASSWORD=admin npm run loadtest -- http://localhost:8787 80
```

## 部署到 Cloudflare

1. 註冊 Cloudflare 帳號，並升級 Workers 付費方案（US$5／月）。
2. 在 Cloudflare 後台 **Workers & Pages → Create → Import a repository** 連結這個 GitHub repo：
   - Build command：`npm run build`
   - Deploy command：`npx wrangler deploy`
3. 部署完成後，在 Worker 的 **Settings → Variables and Secrets** 新增 Secret：`ADMIN_PASSWORD`（主持人密碼）。
4. 網址會是 `https://choose-one.<你的帳號>.workers.dev`。

之後推上 `main` 就會自動部署。**活動前一天（1/14）之後不要再推送。**

也可以在本機直接部署：

```bash
npx wrangler login
```

```bash
npm run deploy
```

```bash
npx wrangler secret put ADMIN_PASSWORD
```

## 活動當天流程

1. 投影電腦開 `/screen`，**點一下畫面啟用音效**（瀏覽器規定），主持人手機開 `/admin` 登入。
2. 在控制台「指定人物」分頁，讓 Kevin Lai 掃他的專屬 QR Code。
3. 玩家掃投影幕上的 QR Code 加入。
4. 主持人按「開始遊戲」→ 每關按「開始本關」→ 每題公布後按「下一題」。
5. 存活人數進入目標範圍（預設 10～20 人）時，投影幕會提示，主持人按「結束遊戲」進入結算。

萬一出狀況：「撤銷本題」可以還原整題的淘汰；玩家列表可以手動復活或淘汰個別玩家。

## 目前進度

- [x] 登入、大廳、斷線自動恢復
- [x] 三種題型（A 標準答案、B 多數決／少數決、C 跟指定人物一樣）、關卡轉場
- [x] 指定人物專屬登入、主持人代選
- [x] 淘汰、全員淘汰作廢、撤銷、跳過、手動復活
- [x] 觀戰模式與表情、結算統計
- [x] 主持人控制台（題庫目前用 JSON 編輯）
- [x] 畫面套用設計稿「版本一：赭紅＋芥末」
- [x] 投影幕內建音樂與音效（Web Audio 合成；手機沒有聲音），控制台可調音量、開關背景音樂與音效
- [ ] 題庫表單編輯器、題目圖片上傳
- [ ] 貼圖上傳與投影幕貼圖
- [ ] 指定人物照片上傳
- [ ] 更多動畫細節
