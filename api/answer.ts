const BANK_URL = 'https://raw.githubusercontent.com/performativechud/rotillion/main/data/bank.json'

type Row = { id: number; answers: Record<string, number> }
let bank: Row[] | null = null
let known: Map<string, number> | null = null

async function getBank(): Promise<Row[]> {
  if (!bank) {
    const res = await fetch(BANK_URL)
    if (!res.ok) throw new Error('bank unavailable')
    bank = (await res.json()) as Row[]
  }
  return bank
}

// Every accepted name in the bank, so a real brainrot answer still scores when
// the prompt's own alias list did not happen to include it.
async function getKnown(): Promise<Map<string, number>> {
  if (known) return known
  const map = new Map<string, number>()
  for (const row of await getBank()) {
    for (const [name, tier] of Object.entries(row.answers)) {
      const cur = map.get(name)
      if (cur === undefined || tier < cur) map.set(name, tier)
    }
  }
  known = map
  return map
}

function normalize(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^the /, '')
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const { id, answer } = req.body ?? {}
  if (typeof id !== 'number' || typeof answer !== 'string')
    return res.status(400).json({ error: 'id and answer required' })
  try {
    const rows = await getBank()
    const prompt = rows[id]
    const key = normalize(answer)
    let tier = 0
    if (prompt && key) {
      tier = prompt.answers[key] ?? 0
      if (!tier) {
        const exact = (await getKnown()).get(key)
        if (exact) tier = exact
        else {
          // Partial name, e.g. "tralalero" for "tralalero tralala".
          for (const [name, t] of Object.entries(prompt.answers)) {
            if (key.length < 4) break
            if (name.includes(key) || key.includes(name)) {
              tier = t
              break
            }
          }
        }
      }
    }
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).json({ tier, points: tier, depth: tier * 10 })
  } catch (e) {
    return res.status(500).json({ error: String(e) })
  }
}
