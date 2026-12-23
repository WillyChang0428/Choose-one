import type { Bank, Vip } from './types'

/** 預設題庫：僅供測試，正式題目請在後台替換 */
export const SEED_VIPS: Record<string, Vip> = {
  kevin: { id: 'kevin', name: 'Kevin Lai', token: '', photo: null },
}

export const SEED_BANK: Bank = {
  rounds: [
    { id: 'r1', title: '第一關：從眾生存', description: '選人數多的那一邊才能活下來！' },
    { id: 'r2', title: '第二關：揣摩上意', description: '選得和 Kevin Lai 一樣才能活下來！' },
    { id: 'r3', title: '第三關：知識大考驗', description: '答對才能活下來！' },
  ],
  questions: [
    { id: 'q1', roundId: 'r1', type: 'B', survive: 'majority', text: '尾牙抽獎，你比較想要？', optionA: '現金 6,000 元', optionB: '最新款手機', seconds: 15 },
    { id: 'q2', roundId: 'r1', type: 'B', survive: 'majority', text: '週末加班，你選？', optionA: '週六加一整天', optionB: '平日每天多留 2 小時', seconds: 15 },
    { id: 'q3', roundId: 'r1', type: 'B', survive: 'majority', text: '一輩子只能吃一種？', optionA: '火鍋', optionB: '燒肉', seconds: 15 },
    { id: 'q4', roundId: 'r2', type: 'C', vipId: 'kevin', text: '老闆的早餐比較可能是？', optionA: '美式咖啡', optionB: '豆漿燒餅', seconds: 15 },
    { id: 'q5', roundId: 'r2', type: 'C', vipId: 'kevin', text: '員工旅遊老闆想去？', optionA: '日本', optionB: '墾丁', seconds: 15 },
    { id: 'q6', roundId: 'r3', type: 'A', correct: 'B', text: '台灣最高的山是？', optionA: '雪山', optionB: '玉山', seconds: 15 },
  ],
}
