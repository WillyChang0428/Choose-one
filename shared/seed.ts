import type { Bank, Vip } from './types'

/** 預設題庫：2027 尾牙題目（同內容在 samples/bank-2027.json，可從控制台一鍵載入） */
export const SEED_VIPS: Record<string, Vip> = {
  kevin: { id: 'kevin', name: 'Kevin Lai', token: '', photo: null },
  james: { id: 'james', name: 'James', token: '', photo: null },
}

export const SEED_BANK: Bank = {
  rounds: [
    {"id": "r1", "title": "第一關：知識大考驗", "description": "答案事先訂好，答對的得分！"},
    {"id": "r2", "title": "第二關：揣摩上意", "description": "猜猜 Kevin 會選哪一個，和他一樣的得分！"},
    {"id": "r3", "title": "第三關：這默有 James（見識）", "description": "James 被迫參與遊戲，選得和 James 一樣的得分！"},
    {"id": "r4", "title": "第四關：從眾生存", "description": "選最多人選的那一邊得分！"},
  ],
  questions: [
    {"id": "q1", "seconds": 15, "roundId": "r1", "type": "A", "correct": "B", "text": "龍蝦有幾隻步足？", "optionA": "6 隻", "optionB": "8 隻"},
    {"id": "q2", "seconds": 15, "roundId": "r1", "type": "A", "correct": "A", "text": "章魚有幾顆心臟？", "optionA": "3 顆", "optionB": "4 顆"},
    {"id": "q3", "seconds": 15, "roundId": "r1", "type": "A", "correct": "B", "text": "大家最熟悉的英文鍵盤排列叫「QWERTY」。當初發明這種排列方式的真正原因是什麼？", "optionA": "為了讓打字速度變快", "optionB": "為了讓打字速度變慢"},
    {"id": "q4", "seconds": 15, "roundId": "r1", "type": "A", "correct": "B", "text": "根據統計，走進便利商店購買「提神飲料（如 B 群、能量飲或黑咖啡）」的單日最高峰時段是？", "optionA": "星期一早上", "optionB": "星期一中午"},
    {"id": "q5", "seconds": 15, "roundId": "r1", "type": "A", "correct": "B", "text": "在尾牙抽大獎的機率上，以下哪一個說法是經過統計與機率學證實的「真實規律」？", "optionA": "連續三年在尾牙槓龜的員工，第四年中大獎的機率會顯著高於前一年剛中獎的人", "optionB": "去年的落空，不會增加也不會減少今年中獎的機率"},
    {"id": "q6", "seconds": 15, "roundId": "r1", "type": "A", "correct": "A", "text": "「腦力激盪」會議的產出，通常比「每個人先安靜寫下來再彙整」還要少。在心理學上主要是因為什麼效應？", "optionA": "生產力阻斷：一次只能一人發言，其他人為了記住想法或分心聽別人講，反而忘記或壓抑了靈感", "optionB": "團體迷思：大家為了維持氣氛和諧，不自覺把創意往主管喜歡的保守方向修正"},
    {"id": "q7", "seconds": 15, "roundId": "r1", "type": "A", "correct": "A", "text": "尾牙大家常舉杯喊「乾杯！」並互相碰杯。中世紀歐洲貴族在宴會上養成「用力碰杯」習慣，最主要的原因是什麼？", "optionA": "讓兩杯酒互相濺入對方杯中，證明酒裡沒有下毒", "optionB": "用清脆的撞擊聲嚇跑躲在餐桌底下的惡靈與厄運"},
    {"id": "q8", "seconds": 15, "roundId": "r2", "type": "C", "vipId": "kevin", "text": "Kevin 會選哪一個？", "optionA": "幫朋友搬家一天", "optionB": "幫朋友顧 2 歲小孩一天"},
    {"id": "q9", "seconds": 15, "roundId": "r2", "type": "C", "vipId": "kevin", "text": "Kevin 會選哪一個？", "optionA": "颱風假永遠放在週末", "optionB": "颱風假永遠只放半天"},
    {"id": "q10", "seconds": 15, "roundId": "r2", "type": "C", "vipId": "kevin", "text": "Kevin 會選哪一個？", "optionA": "一輩子不能吃白飯", "optionB": "一輩子不能吃麵"},
    {"id": "q11", "seconds": 15, "roundId": "r2", "type": "C", "vipId": "kevin", "text": "Kevin 會選哪一個？", "optionA": "每次打噴嚏都會有貓叫聲", "optionB": "每次打哈欠都會有狗叫聲"},
    {"id": "q12", "seconds": 15, "roundId": "r2", "type": "C", "vipId": "kevin", "text": "Kevin 會選哪一個？", "optionA": "隨時可以哭出來", "optionB": "永遠不會哭"},
    {"id": "q13", "seconds": 15, "roundId": "r2", "type": "C", "vipId": "kevin", "text": "Kevin 會選哪一個？", "optionA": "每天早上醒來都在不同的床上", "optionB": "每天晚上都要站著睡"},
    {"id": "q14", "seconds": 15, "roundId": "r2", "type": "C", "vipId": "kevin", "text": "Kevin 會選哪一個？", "optionA": "沒有手機一年", "optionB": "沒有朋友一年"},
    {"id": "q15", "seconds": 15, "roundId": "r2", "type": "C", "vipId": "kevin", "text": "Kevin 會選哪一個？", "optionA": "一張中 10,000 元的刮刮樂", "optionB": "10 張還沒刮過的 2,000 元刮刮樂"},
    {"id": "q16", "seconds": 15, "roundId": "r3", "type": "C", "vipId": "james", "text": "James 會選哪一個？", "optionA": "說話只能用押韻的", "optionB": "說話只能用唱的"},
    {"id": "q17", "seconds": 15, "roundId": "r3", "type": "C", "vipId": "james", "text": "James 會選哪一個？", "optionA": "每天只能講 100 個字", "optionB": "每天要講滿 10,000 個字才能睡覺"},
    {"id": "q18", "seconds": 15, "roundId": "r3", "type": "C", "vipId": "james", "text": "James 會選哪一個？", "optionA": "手機鈴聲永遠是自己唱的歌", "optionB": "鬧鐘永遠是女兒的聲音叫你起床"},
    {"id": "q19", "seconds": 15, "roundId": "r3", "type": "C", "vipId": "james", "text": "James 會選哪一個？", "optionA": "開會講完話會有罐頭笑聲", "optionB": "開會時心裡的話會被投影出來"},
    {"id": "q20", "seconds": 15, "roundId": "r3", "type": "C", "vipId": "james", "text": "James 會選哪一個？", "optionA": "能原諒所有人", "optionB": "被所有人原諒"},
    {"id": "q21", "seconds": 15, "roundId": "r3", "type": "C", "vipId": "james", "text": "James 會選哪一個？", "optionA": "頭髮每天會隨機變一種顏色", "optionB": "眉毛每天會隨機變一種形狀"},
    {"id": "q22", "seconds": 15, "roundId": "r3", "type": "C", "vipId": "james", "text": "James 會選哪一個？", "optionA": "一緊張就開始唱國歌", "optionB": "一尷尬就開始跳舞"},
    {"id": "q23", "seconds": 15, "roundId": "r3", "type": "C", "vipId": "james", "text": "James 會選哪一個？", "optionA": "永遠不用睡覺", "optionB": "永遠不用吃飯"},
    {"id": "q24", "seconds": 15, "roundId": "r3", "type": "C", "vipId": "james", "text": "James 會選哪一個？", "optionA": "會飛，但只能飛 1 公尺高", "optionB": "會隱形，但只能隱形 5 秒"},
    {"id": "q25", "seconds": 15, "roundId": "r4", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "腳變成手的大小", "optionB": "手變成腳的大小"},
    {"id": "q26", "seconds": 15, "roundId": "r4", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "跟喜歡的同事做一份會被打槍的專案", "optionB": "跟討厭的同事做一份會被稱讚的專案"},
    {"id": "q27", "seconds": 15, "roundId": "r4", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "知道所有問題的答案", "optionB": "永遠可以問對的問題"},
    {"id": "q28", "seconds": 15, "roundId": "r4", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "做一件讓你後悔的事", "optionB": "後悔沒做一件事"},
    {"id": "q29", "seconds": 15, "roundId": "r4", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "做對的事，但被所有人誤會", "optionB": "被所有人認同，但知道自己做錯了"},
    {"id": "q30", "seconds": 15, "roundId": "r4", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "聽得懂所有動物說話", "optionB": "會講世界上所有語言"},
    {"id": "q31", "seconds": 15, "roundId": "r4", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "週一到週五，每天工作 8 小時", "optionB": "週一到週六，每天工作 5 小時"},
    {"id": "q32", "seconds": 15, "roundId": "r4", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "冰淇淋永遠是融化的", "optionB": "洋芋片永遠是軟的"},
    {"id": "q33", "seconds": 15, "roundId": "r4", "type": "B", "survive": "majority", "text": "你寧願？", "optionA": "每次吃飯都有人在旁邊直播", "optionB": "每次吃飯都要自己一個人吃"},
  ],
}
