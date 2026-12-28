/** 依文字長度挑字級：steps 是 [最多幾個字, 字級 px]，由短到長排列；超過最後一級就用 fallback */
export function fitSize(text: string | null | undefined, steps: [number, number][], fallback: number): string {
  const n = [...(text ?? '')].length
  for (const [max, px] of steps) if (n <= max) return `${px}px`
  return `${fallback}px`
}
