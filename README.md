# 殘酷二選一（Choose-one）

尾牙用的即時二選一積分遊戲。玩家用手機掃 QR Code 加入，答對得分（第一關搶快：1～2 分，答越快越高；其他關卡 1 分），積分前 20 名獲獎。完整規則見 [SPEC.md](./SPEC.md)。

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

## 題庫

- `samples/bank-2027.json`：尾牙題庫（三關：知識大考驗 8 題、從眾生存 12 題、選少的贏 11 題）。控制台「題庫」分頁按「**載入尾牙題庫**」再按「儲存題庫」即可。
- `samples/test-bank.json`：30 題測試題，可用「匯入」載入。

## 部署到 Cloudflare

試玩用免費方案就夠；正式活動前再升級 Workers 付費方案（US$5／月）。

### 方法一：Cloudflare 後台連結 GitHub（推薦，之後推送會自動部署）

1. 登入 Cloudflare，進入 **Workers & Pages → Create → Import a repository**，選這個 GitHub repo。
2. 設定：
   - Project name：`choose-one`（要和 `wrangler.jsonc` 的 `name` 一樣）
   - Build command：`npm run build`
   - Deploy command：`npx wrangler deploy`
   - 要部署的分支：開發期間選 `claude/youthful-feynman-awc41t`（Settings → Build → Branch control 的 Production branch）；合併到 `main` 後再改回 `main`。
     預覽網址不支援 Durable Object，所以要用「正式」分支部署。
3. 第一次部署完成後，到 Worker 的 **Settings → Variables and Secrets** 新增 **Secret**：`ADMIN_PASSWORD`（主持人密碼）。
4. 網址會是 `https://choose-one.<你的帳號子網域>.workers.dev`。

Node.js 版本由 `.node-version` 指定為 22。

> 改了 Production branch 之後，按 Retry 只會重跑舊的那次（還是 `main`）。要等該分支有新的推送，才會用新分支打包部署。

### 方法二：在自己的電腦部署

需要 Node.js 22 以上與 git。

```bash
git clone -b claude/youthful-feynman-awc41t https://github.com/WillyChang0428/Choose-one.git
```

```bash
cd Choose-one && npm install
```

```bash
npx wrangler login
```

```bash
npm run deploy
```

```bash
npx wrangler secret put ADMIN_PASSWORD
```

### 試玩檢查清單

- 投影電腦開 `/screen`，點一下啟用音效，確認聲音從喇叭出來、音量合適。
- 主持人用手機開 `/admin`，輸入密碼登入。
- 找幾個人用**行動網路**掃 QR Code 加入，跑完一輪。
- 測試鎖屏後再打開手機，看是否自動回到遊戲。

**活動前一天（1/14）之後不要再推送或部署。**

## 活動當天流程

1. 投影電腦開 `/screen`，**點一下畫面啟用音效**（瀏覽器規定），主持人手機開 `/admin` 登入。
2. 在控制台「指定人物」分頁，讓 Kevin 掃他的專屬 QR Code。
3. 玩家掃投影幕上的 QR Code 加入。
4. 主持人按「開始遊戲」，之後會**自動進行**：關卡轉場 6 秒後自動出題、公布結果 8 秒後自動下一題（秒數可在「設定」調整，也可關閉自動進行）。需要串場或處理狀況時，按控制台上方的「**暫停**」，倒數和自動進行都會停住。
5. 題目出完會自動進入結算（主持人也可以隨時按「結束遊戲」），投影幕列出積分前 20 名得獎者。

萬一出狀況：「撤銷本題」可以收回整題的得分並重出這一題；控制台「玩家」分頁可以即時看到每個人的分數與名次。

## 目前進度

- [x] 登入、大廳、斷線自動恢復
- [x] 三種題型（A 標準答案、B 多數決／少數決、C 跟指定人物一樣）、關卡轉場
- [x] 指定人物專屬登入、主持人代選
- [x] 積分制：答對得 1 分、同分比答對時間、前 20 名得獎；撤銷、跳過
- [x] 表情、結算統計
- [x] 主持人控制台
- [x] 畫面套用設計稿「版本一：赭紅＋芥末」
- [x] 投影幕內建音樂與音效（Web Audio 合成；手機沒有聲音），控制台可調音量、開關背景音樂與音效
- [x] 題庫表單編輯器（關卡、題目、排序、複製），題目與選項圖片上傳（瀏覽器自動壓縮成 WebP）
- [x] 題庫匯出／匯入（JSON，圖片內嵌）
- [ ] 貼圖上傳與投影幕貼圖
- [x] 指定人物照片上傳
- [ ] 更多動畫細節
