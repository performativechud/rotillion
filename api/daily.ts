const BANK_URL = 'https://raw.githubusercontent.com/performativechud/rotillion/main/data/bank.json'
const DAY_MS = 86_400_000

type Row = { id: number; text: string }
let cache: Promise<Row[]> | null = null

function getBank(): Promise<Row[]> {
  if (!cache) {
    cache = fetch(BANK_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`bank unavailable (${res.status})`)
        return res.json() as Promise<Row[]>
      })
      .catch((e) => {
        cache = null // retry on the next request instead of caching the failure
        throw e
      })
  }
  return cache
}

export default async function handler(_req: any, res: any) {
  try {
    const rows = await getBank()
    const day = Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / DAY_MS) + 1
    const start = (day * 7) % rows.length
    const prompts = Array.from({ length: 7 }, (_, i) => {
      const p = rows[(start + i) % rows.length]
      return { id: p.id, text: p.text }
    })
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).json({ day, prompts })
  } catch (e) {
    res.status(503).json({ error: String(e) })
  }
}
