import type { Bank, Vip } from './types'

/** 預設題庫：2027 尾牙題目（同內容在 samples/bank-2027.json，可從控制台一鍵載入） */
export const SEED_VIPS: Record<string, Vip> = {}

export const SEED_BANK: Bank = {
  rounds: [
    {"id": "r1", "title": "第一關：知識大考驗", "description": "答案事先訂好，答對的得分！"},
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
    {"id": "q10", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "每次吃飯都有人在旁邊直播", "optionB": "每次吃飯都要自己一個人吃"},
    {"id": "q11", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "一輩子不能吃白飯", "optionB": "一輩子不能吃麵"},
    {"id": "q12", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "冰淇淋永遠是融化的", "optionB": "洋芋片永遠是軟的"},
    {"id": "q13", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "知道所有問題的答案", "optionB": "永遠可以問對的問題"},
    {"id": "q14", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "說話只能用押韻的", "optionB": "說話只能用唱的"},
    {"id": "q15", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "幫朋友搬家一天", "optionB": "幫朋友顧 2 歲小孩一天"},
    {"id": "q16", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "沒有手機一年", "optionB": "沒有朋友一年"},
    {"id": "q17", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "永遠不用睡覺", "optionB": "永遠不用吃飯"},
    {"id": "q18", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "聽得懂所有動物說話", "optionB": "會講世界上所有語言"},
    {"id": "q19", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "每天早上醒來都在不同的床上", "optionB": "每天晚上睡覺都要站著睡"},
    {"id": "q20", "seconds": 15, "roundId": "r2", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "一緊張就開始唱國歌", "optionB": "一尷尬就開始跳舞"},
    {"id": "q21", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "開會講完話會有罐頭笑聲", "optionB": "開會時心裡的話會被投影出來"},
    {"id": "q22", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "會飛，但只能飛 1 公尺高", "optionB": "會隱形，但只能隱形 5 秒"},
    {"id": "q23", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "隨時可以哭出來", "optionB": "永遠不會哭"},
    {"id": "q24", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "每天只能講 100 個字", "optionB": "每天要講滿 10,000 個字才能睡覺"},
    {"id": "q25", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "做一件讓你後悔的事", "optionB": "後悔沒做一件事"},
    {"id": "q26", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "週一到週五，每天工作 8 小時", "optionB": "週一到週六，每天工作 5 小時"},
    {"id": "q27", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "腳變成手的大小", "optionB": "手變成腳的大小"},
    {"id": "q28", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "跟喜歡的同事做一份會被打槍的專案", "optionB": "跟討厭的同事做一份會被稱讚的專案"},
    {"id": "q29", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "頭髮每天會隨機變一種顏色", "optionB": "眉毛每天會隨機變一種形狀"},
    {"id": "q30", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "每次打噴嚏都會有貓叫聲", "optionB": "每次打哈欠都會有狗叫聲"},
    {"id": "q31", "seconds": 15, "roundId": "r3", "type": "B", "survive": "minority", "text": "你寧願？", "optionA": "一張中 10,000 元的刮刮樂", "optionB": "10 張還沒刮過的 2,000 元刮刮樂"},
  ],
}
