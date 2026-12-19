const BANK_URL = 'https://raw.githubusercontent.com/performativechud/rotillion/main/data/bank.json'
const DAY_MS = 86_400_000
const EPOCH = Date.UTC(2026, 0, 1)

type Row = { id: number; text: string; answers?: Record<string, number> }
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

// mulberry32: small deterministic PRNG so every player sees the same set.
function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

// The bank is generated in template families, so taking 7 in a row repeats the
// same prompt shape all day. Shuffle by day instead and the set looks mixed.
// Prompts also avoid sharing an answer, so one name never pays twice in a run.
export function pick(rows: Row[], day: number): Row[] {
  const rand = seeded(day * 2654435761)
  const idx = rows.map((_, i) => i)
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[idx[i], idx[j]] = [idx[j], idx[i]]
  }
  const picked: Row[] = []
  const used = new Set<string>()
  for (const i of idx) {
    if (picked.length === 7) break
    const keys = Object.keys(rows[i].answers ?? {})
    if (keys.some((k) => used.has(k))) continue
    keys.forEach((k) => used.add(k))
    picked.push(rows[i])
  }
  // Fallback: the bank is large, but never return a short set.
  for (const i of idx) {
    if (picked.length === 7) break
    if (!picked.includes(rows[i])) picked.push(rows[i])
  }
  return picked
}

export default async function handler(req: any, res: any) {
  try {
    const rows = await getBank()
    const today = Math.floor((Date.now() - EPOCH) / DAY_MS) + 1
    const asked = Number(new URL(req.url ?? '/', 'http://x').searchParams.get('day'))
    // Archive: any real day up to today. Garbage falls back to today's set.
    const day = Number.isInteger(asked) && asked >= 1 && asked <= today ? asked : today
    const prompts = pick(rows, day).map((p) => ({ id: p.id, text: p.text }))
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).json({ day, today, prompts })
  } catch (e) {
    res.status(503).json({ error: String(e) })
  }
}
