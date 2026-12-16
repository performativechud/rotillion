const BANK_URL = 'https://raw.githubusercontent.com/performativechud/rotillion/main/data/bank.json'

type Row = { id: number; answers: Record<string, number> }
let bank: Row[] | null = null

async function getBank(): Promise<Row[]> {
  if (!bank) {
    const res = await fetch(BANK_URL)
    if (!res.ok) throw new Error('bank unavailable')
    bank = (await res.json()) as Row[]
  }
  return bank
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
    const prompt = (await getBank())[id]
    const tier = prompt && typeof answer === 'string' && answer.trim() ? (prompt.answers[normalize(answer)] ?? 0) : 0
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).json({ tier, points: tier, depth: tier * 10 })
  } catch (e) {
    return res.status(500).json({ error: String(e) })
  }
}
