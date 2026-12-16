export type Tier = 10 | 15 | 30 | 60 | 85 | 100

export type Kind = 'char' | 'slang' | 'sound' | 'dance' | 'food' | 'object' | 'game' | 'person'

export type Entity = {
  n: string
  k: Kind
  t: string[]
  tier: Tier
  a?: string[]
}

export type Prompt = {
  id: number
  text: string
  answers: Record<string, Tier>
}

export const POINTS: Tier[] = [10, 15, 30, 60, 85, 100]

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
