import bank from '../data/bank.json'
import { normalize, type Tier } from '../data/types'

const DAY_MS = 86_400_000
const EPOCH = Date.UTC(2026, 0, 1)

export function dayNumber(now = new Date()): number {
  return Math.floor((now.getTime() - EPOCH) / DAY_MS) + 1
}

export function daily(now = new Date()) {
  const day = dayNumber(now)
  const start = (day * 7) % bank.length
  const prompts = Array.from({ length: 7 }, (_, i) => {
    const p = bank[(start + i) % bank.length]
    return { id: p.id, text: p.text }
  })
  return { day, prompts }
}

export type Scored = { tier: Tier | 0; points: number; depth: number }

export function score(promptId: number, raw: string): Scored {
  const prompt = bank[promptId]
  if (!prompt || !raw.trim()) return { tier: 0, points: 0, depth: 0 }
  const tier = (prompt.answers as Record<string, Tier>)[normalize(raw)]
  if (!tier) return { tier: 0, points: 0, depth: 0 }
  return { tier, points: tier, depth: tier * 10 }
}
