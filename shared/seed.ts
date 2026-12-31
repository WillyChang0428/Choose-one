import type { Bank, Vip } from './types'

/** 預設題庫：2027 尾牙題目（同內容在 samples/bank-2027.json，可從控制台一鍵載入） */
export const SEED_VIPS: Record<string, Vip> = {}

export const SEED_BANK: Bank = {
  rounds: [
    {"id": "r1", "title": "第一關：知識大考驗", "description": "答對得分，答越快分數越高！", "speed": true},
    {"id": "r2", "title": "第二關：從眾生存", "description": "選最多人選的那一邊得分！"},
    {"id": "r3", "title": "第三關：選少的贏", "description": "選最少人選的那一邊得分！"},
  ],
  questions: [
    {"id": "q1", "seconds": 15, "roundId": "r1", "type": "A", "correct": "B", "text": "公司的同事當中，重複的英文名字有幾種？", "optionA": "3 種", "optionB": "5 種"},
    {"id": "q2", "seconds": 15, "roundId": "r1", "type": "A", "correct": "B", "text": "剩餘休假天數的通知是誰算的？", "optionA": "Eva", "optionB": "Mandy"},
    {"id": "q3", "seconds": 15, "roundId": "r1", "type": "A", "correct": "B", "text": "公司的收款帳號是哪一間銀行？", "optionA": "華南", "optionB": "玉山"},
    {"id": "q4", "seconds": 15, "roundId": "r1", "type": "A", "correct": "A", "text": "開發部有幾個人？", "optionA": "4 個", "optionB": "5 個"},
    {"id": "q5", "seconds": 15, "roundId": "r1", "type": "A", "correct": "A", "text": "請問現在是誰發出王金發的聲音？", "optionA": "Mandy", "optionB": "Sabrina"},
    {"id": "q6", "seconds": 15, "roundId": "r1", "type": "A", "correct": "A", "text": "Mei 喜歡的灌籃高手角色是？", "optionA": "宮城良田", "optionB": "三井壽"},
    {"id": "q7", "seconds": 15, "roundId": "r1", "type": "A", "correct": "A", "text": "Celine 喜歡的 Super Junior 成員是誰？", "optionA": "東海", "optionB": "銀赫"},
    {"id": "q8", "seconds": 15, "roundId": "r1", "type": "A", "correct": "B", "text": "Monica 喜歡的 Super Junior 成員是誰？", "optionA": "東海", "optionB": "銀赫"},
    {"id": "q9", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "颱風假永遠放在週末", "optionB": "颱風假永遠只放半天"},
    {"id": "q10", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "唱歌永遠超級難聽", "optionB": "唱任何歌詞都會變成佛經"},
    {"id": "q11", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "一輩子不能吃白飯", "optionB": "一輩子不能吃麵"},
    {"id": "q12", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "不小心把抱怨工作的話傳給老闆", "optionB": "不小心把同事八卦傳到大群組"},
    {"id": "q13", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "過紅綠燈永遠是黃燈的能力", "optionB": "不會溺死、但也不會游泳的能力"},
    {"id": "q14", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "說話只能用唱的", "optionB": "永遠只能說反話"},
    {"id": "q15", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "每次打噴嚏會噴亮片", "optionB": "每次打嗝會吹泡泡"},
    {"id": "q16", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "可以穿牆，但有 10% 機率卡住", "optionB": "可以隱形，但只有閉眼的時候"},
    {"id": "q17", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "永遠都睡不飽，但不會遲到", "optionB": "永遠都睡很飽，但會遲到"},
    {"id": "q18", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "追劇永遠會被劇透", "optionB": "追的劇永遠會爛尾"},
    {"id": "q19", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "永遠感覺臉上有一根頭髮", "optionB": "永遠感覺襪子裡有小石頭"},
    {"id": "q20", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "出門就會發現東西沒帶", "optionB": "睡覺一關燈就會想上廁所"},
    {"id": "q21", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "開會講完話會有罐頭笑聲", "optionB": "開會時心裡的話會被投影出來"},
    {"id": "q22", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "會飛，但只能飛 1 公尺高", "optionB": "會隱形，但只能隱形 5 秒"},
    {"id": "q23", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "吃很少就飽了，但很胖", "optionB": "怎麼吃都吃不飽，但很瘦"},
    {"id": "q24", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "臉像金城武，但身高只有 130", "optionB": "身高 180，但長得像水滴魚"},
    {"id": "q25", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "當超級英雄，但沒有人知道", "optionB": "當超級偶像，但總是被跟拍"},
    {"id": "q26", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "週一到週五，每天工作 8 小時", "optionB": "週一到週六，每天工作 5 小時"},
    {"id": "q27", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "腳變成手的大小", "optionB": "手變成腳的大小"},
    {"id": "q28", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "跟喜歡的同事做一份會被打槍的專案", "optionB": "跟討厭的同事做一份會被稱讚的專案"},
    {"id": "q29", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "輸入密碼永遠都顯示密碼錯誤", "optionB": "忘記密碼時，新密碼永遠都顯示和舊密碼相同"},
    {"id": "q30", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "每次講話都自帶鼓聲", "optionB": "每次坐下就全場拍手"},
    {"id": "q31", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "一張中 10,000 元的刮刮樂", "optionB": "10 張還沒刮過的 2,000 元刮刮樂"},
  ],
}
