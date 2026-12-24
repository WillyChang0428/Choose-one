// 圖片在主持人的瀏覽器先壓縮（WebP，瀏覽器不支援時改用 JPEG），再上傳到伺服器。

import type { Bank } from '~~/shared/types'

export async function compressImage(file: Blob, maxSide = 1280, quality = 0.85): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
  const w = Math.max(1, Math.round(bmp.width * scale))
  const h = Math.max(1, Math.round(bmp.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  const toBlob = (type: string) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, quality))
  let blob = await toBlob('image/webp')
  // Safari 不支援輸出 WebP，會退回 PNG；改用 JPEG 比較小
  if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg')
  if (!blob) throw new Error('圖片處理失敗')
  return blob
}

export async function uploadImage(blob: Blob, adminKey: string): Promise<string> {
  const res = await fetch('/api/admin/image', {
    method: 'POST',
    headers: { 'content-type': blob.type, 'x-admin-key': adminKey },
    body: blob,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error ?? '上傳失敗')
  return data.url as string
}

// ---------- 匯出／匯入（圖片內嵌成 data URL，方便備份） ----------

export interface BankExport extends Bank {
  images?: Record<string, string>
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

function bankImageUrls(bank: Bank): string[] {
  const urls = new Set<string>()
  for (const q of bank.questions) for (const u of [q.image, q.imageA, q.imageB]) if (u) urls.add(u)
  return [...urls]
}

export async function exportBank(bank: Bank): Promise<BankExport> {
  const images: Record<string, string> = {}
  for (const url of bankImageUrls(bank)) {
    const res = await fetch(url)
    if (res.ok) images[url] = await blobToDataUrl(await res.blob())
  }
  return { ...structuredClone(toRaw(bank)), images }
}

/** 匯入：把內嵌圖片重新上傳，換成新的網址 */
export async function importBank(data: BankExport, adminKey: string): Promise<Bank> {
  if (!data || !Array.isArray(data.rounds) || !Array.isArray(data.questions)) throw new Error('不是題庫檔案')
  const map = new Map<string, string>()
  for (const [oldUrl, dataUrl] of Object.entries(data.images ?? {})) {
    const blob = await (await fetch(dataUrl)).blob()
    map.set(oldUrl, await uploadImage(blob, adminKey))
  }
  const fix = (u?: string | null) => (u ? map.get(u) ?? u : null)
  return {
    rounds: data.rounds,
    questions: data.questions.map((q) => ({ ...q, image: fix(q.image), imageA: fix(q.imageA), imageB: fix(q.imageB) })),
  }
}
