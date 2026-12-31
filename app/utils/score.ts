/** 分數顯示：整數照原樣，有小數就最多兩位（1.5、12.37） */
export function fmtScore(n: number | null | undefined): string {
  if (n == null) return '0'
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, '')
}
