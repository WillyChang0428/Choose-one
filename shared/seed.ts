import type { Bank, Vip } from './types'

/** 預設題庫：僅供測試，正式題目請在後台替換（同內容也在 samples/test-bank.json，可從控制台匯入） */
export const SEED_VIPS: Record<string, Vip> = {
  kevin: { id: 'kevin', name: 'Kevin Lai', token: '', photo: null },
}

export const SEED_BANK: Bank = {
  rounds: [
    {"id": "r1", "title": "第一關：從眾生存", "description": "選人數多的那一邊才能活下來！"},
    {"id": "r2", "title": "第二關：揣摩上意", "description": "選得和 Kevin Lai 一樣才能活下來！"},
    {"id": "r3", "title": "第三關：知識大考驗", "description": "答對才能活下來！"},
  ],
  questions: [
    {"id": "q1", "roundId": "r1", "type": "B", "survive": "majority", "text": "尾牙抽獎，你比較想要？", "optionA": "現金 6,000 元", "optionB": "最新款手機", "seconds": 15},
    {"id": "q2", "roundId": "r1", "type": "B", "survive": "majority", "text": "週末加班，你選？", "optionA": "週六加一整天", "optionB": "平日每天多留 2 小時", "seconds": 15},
    {"id": "q3", "roundId": "r1", "type": "B", "survive": "majority", "text": "一輩子只能吃一種？", "optionA": "火鍋", "optionB": "燒肉", "seconds": 15},
    {"id": "q4", "roundId": "r1", "type": "B", "survive": "majority", "text": "你比較能接受？", "optionA": "一年不能喝手搖飲", "optionB": "一年不能吃炸雞", "seconds": 15},
    {"id": "q5", "roundId": "r1", "type": "B", "survive": "majority", "text": "工作群組的訊息，你是？", "optionA": "秒回派", "optionB": "下班再說派", "seconds": 15},
    {"id": "q6", "roundId": "r1", "type": "B", "survive": "majority", "text": "只能選一個超能力？", "optionA": "瞬間移動，再也不塞車", "optionB": "讀心術，知道老闆在想什麼", "seconds": 15},
    {"id": "q7", "roundId": "r1", "type": "B", "survive": "majority", "text": "如果可以選，你寧願？", "optionA": "一週上 4 天、每天 10 小時", "optionB": "一週上 5 天、每天 8 小時", "seconds": 15},
    {"id": "q8", "roundId": "r1", "type": "B", "survive": "majority", "text": "年終獎金入帳，第一件事？", "optionA": "先存起來", "optionB": "先犒賞自己", "seconds": 15},
    {"id": "q9", "roundId": "r1", "type": "B", "survive": "majority", "text": "你比較怕哪一個？", "optionA": "蟑螂突然飛起來", "optionB": "手機只剩 1% 電", "seconds": 15},
    {"id": "q10", "roundId": "r1", "type": "B", "survive": "majority", "text": "出國旅遊，你是？", "optionA": "行程排滿派", "optionB": "隨興放空派", "seconds": 15},
    {"id": "q11", "roundId": "r2", "type": "C", "vipId": "kevin", "text": "老闆的早餐比較可能是？", "optionA": "美式咖啡", "optionB": "豆漿燒餅", "seconds": 15},
    {"id": "q12", "roundId": "r2", "type": "C", "vipId": "kevin", "text": "員工旅遊，老闆想去？", "optionA": "日本", "optionB": "墾丁", "seconds": 15},
    {"id": "q13", "roundId": "r2", "type": "C", "vipId": "kevin", "text": "老闆的假日比較可能在？", "optionA": "打高爾夫", "optionB": "在家追劇", "seconds": 15},
    {"id": "q14", "roundId": "r2", "type": "C", "vipId": "kevin", "text": "KTV 老闆第一首會點？", "optionA": "經典老歌", "optionB": "最新流行歌", "seconds": 15},
    {"id": "q15", "roundId": "r2", "type": "C", "vipId": "kevin", "text": "老闆比較喜歡？", "optionA": "貓", "optionB": "狗", "seconds": 15},
    {"id": "q16", "roundId": "r2", "type": "C", "vipId": "kevin", "text": "開會時老闆比較常說？", "optionA": "「這個很好，但是…」", "optionB": "「大家還有沒有問題？」", "seconds": 15},
    {"id": "q17", "roundId": "r2", "type": "C", "vipId": "kevin", "text": "老闆的手機桌布比較可能是？", "optionA": "家人照片", "optionB": "風景照", "seconds": 15},
    {"id": "q18", "roundId": "r2", "type": "C", "vipId": "kevin", "text": "鳳梨可以加在披薩上嗎？老闆認為？", "optionA": "可以", "optionB": "不行", "seconds": 15},
    {"id": "q19", "roundId": "r2", "type": "C", "vipId": "kevin", "text": "老闆退休後比較想？", "optionA": "環遊世界", "optionB": "回鄉下種田", "seconds": 15},
    {"id": "q20", "roundId": "r2", "type": "C", "vipId": "kevin", "text": "尾牙表演老闆比較想看？", "optionA": "員工熱舞", "optionB": "主管反串", "seconds": 15},
    {"id": "q21", "roundId": "r3", "type": "A", "correct": "B", "text": "台灣最高的山是？", "optionA": "雪山", "optionB": "玉山", "seconds": 15},
    {"id": "q22", "roundId": "r3", "type": "A", "correct": "B", "text": "下列哪個節日的日期，是依照國曆（陽曆）來決定？", "optionA": "端午節", "optionB": "清明節", "seconds": 15},
    {"id": "q23", "roundId": "r3", "type": "A", "correct": "A", "text": "包紅包時，通常會避開哪個數字？", "optionA": "4", "optionB": "8", "seconds": 15},
    {"id": "q24", "roundId": "r3", "type": "A", "correct": "A", "text": "章魚有幾顆心臟？", "optionA": "3 顆", "optionB": "1 顆", "seconds": 15},
    {"id": "q25", "roundId": "r3", "type": "A", "correct": "B", "text": "香蕉「樹」其實是？", "optionA": "樹木", "optionB": "大型草本植物", "seconds": 15},
    {"id": "q26", "roundId": "r3", "type": "A", "correct": "B", "text": "人體最大的器官是？", "optionA": "肝臟", "optionB": "皮膚", "seconds": 15},
    {"id": "q27", "roundId": "r3", "type": "A", "correct": "A", "text": "2027 年農曆新年過後，是什麼生肖年？", "optionA": "羊", "optionB": "猴", "seconds": 15},
    {"id": "q28", "roundId": "r3", "type": "A", "correct": "A", "text": "太陽光照到地球大約需要？", "optionA": "8 分鐘", "optionB": "8 秒", "seconds": 15},
    {"id": "q29", "roundId": "r3", "type": "A", "correct": "A", "text": "大貓熊的食物中，竹子大約佔多少？", "optionA": "超過 9 成", "optionB": "大約一半", "seconds": 15},
    {"id": "q30", "roundId": "r3", "type": "A", "correct": "A", "text": "「一石二鳥」的英文說法是？", "optionA": "Kill two birds with one stone", "optionB": "A bird in the hand", "seconds": 15},
  ],
}
