const BANK_URL = 'https://raw.githubusercontent.com/performativechud/rotillion/main/data/bank.json'

type Row = { id: number; text: string; answers: Record<string, number> }

let cache: Promise<{ rows: Row[]; byId: Map<number, Row> }> | null = null

async function load() {
  const res = await fetch(BANK_URL)
  if (!res.ok) throw new Error(`bank unavailable (${res.status})`)
  const rows = (await res.json()) as Row[]
  return { rows, byId: new Map(rows.map((row) => [row.id, row])) }
}

function getBank() {
  if (!cache) cache = load().catch((e) => ((cache = null), Promise.reject(e)))
  return cache
}

// Same rule as data/types.ts. Copied because Vercel compiles api/ on its own,
// and tests/scoring.test.ts fails if the two ever disagree.
export function normalize(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^the /, '')
}

// Levenshtein distance, abandoned once it passes `limit` so a wrong guess is cheap.
function edit(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
      if (cur[j] < best) best = cur[j]
    }
    if (best > limit) return limit + 1
    prev = cur
  }
  return prev[b.length]
}

function sameWords(a: string, b: string): boolean {
  const x = a.split(' ')
  const y = b.split(' ')
  if (x.length !== y.length) return false
  return [...x].sort().join(' ') === [...y].sort().join(' ')
}

// A word is a typo of another when it is off by one letter and shares its
// opening letters, so "crocadilo" passes but "duggy" for "wuggy" does not.
function typo(a: string, b: string): boolean {
  if (a === b) return true
  if (a.length < 4 || b.length < 4) return false
  if (a.length < 7 || b.length < 7) {
    if (a[0] !== b[0] || a[1] !== b[1]) return false
  }
  return edit(a, b, 1) <= 1
}

function sameWordsWithTypos(a: string, b: string): boolean {
  const x = a.split(' ')
  const y = b.split(' ')
  if (x.length !== y.length) return false
  const used = new Set<number>()
  for (const word of x) {
    let hit = false
    for (let i = 0; i < y.length; i++) {
      if (used.has(i)) continue
      if (typo(word, y[i])) {
        used.add(i)
        hit = true
        break
      }
    }
    if (!hit) return false
  }
  return true
}

// Scores against the prompt's own accepted names only: the prompt's condition
// is what makes an answer valid, so names from other prompts never count.
// Within that list it is forgiving: whole words, reordered words, and typos.
export function scoreAnswer(answers: Record<string, number>, raw: string): number {
  const key = normalize(raw)
  if (!key) return 0
  const exact = answers[key]
  if (exact) return exact
  if (key.length < 4) return 0
  const guess = ` ${key} `
  for (const [name, tier] of Object.entries(answers)) {
    if (name.length < 4) continue
    const full = ` ${name} `
    if (full.includes(guess) || guess.includes(full)) return tier
    if (sameWords(key, name)) return tier
  }
  for (const [name, tier] of Object.entries(answers)) {
    if (name.length < 4) continue
    if (sameWordsWithTypos(key, name)) return tier
  }
  return 0
}

// One sample per tier, rarest first, so the reveal teaches the range.
export function examples(answers: Record<string, number>, n = 3) {
  const byTier = new Map<number, string>()
  for (const [name, tier] of Object.entries(answers)) if (!byTier.has(tier)) byTier.set(tier, name)
  return [...byTier.entries()]
    .sort((a, b) => b[0] - a[0])
    .slice(0, n)
    .map(([tier, name]) => ({ name, tier }))
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const { id, answer } = req.body ?? {}
  if (typeof id !== 'number' || typeof answer !== 'string')
    return res.status(400).json({ error: 'id and answer required' })
  try {
    const { byId } = await getBank()
    const prompt = byId.get(id)
    const tier = prompt ? scoreAnswer(prompt.answers, answer) : 0
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).json({
      tier,
      points: tier,
      depth: tier * 10,
      examples: prompt ? examples(prompt.answers) : [],
    })
  } catch (e) {
    return res.status(503).json({ error: String(e) })
  }
}
