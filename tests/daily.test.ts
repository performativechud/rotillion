import { describe, expect, test } from 'bun:test'
import bank from '../data/bank.json'
import { pick } from '../api/daily'

const rows = bank as { id: number; text: string; answers: Record<string, number> }[]

describe('daily pick', () => {
  test('returns seven prompts for many days', () => {
    for (const day of [1, 42, 128, 353, 900]) {
      expect(pick(rows, day)).toHaveLength(7)
    }
  })

  test('a day never repeats a prompt', () => {
    for (const day of [1, 42, 128, 353, 900]) {
      const ids = pick(rows, day).map((p) => p.id)
      expect(new Set(ids).size).toBe(7)
    }
  })

  test('no answer can score twice in one day', () => {
    for (const day of [1, 42, 128, 353, 900]) {
      const seen = new Set<string>()
      for (const prompt of pick(rows, day)) {
        for (const name of Object.keys(prompt.answers)) {
          expect(seen.has(name)).toBe(false)
          seen.add(name)
        }
      }
    }
  })

  test('the set is the same for the same day', () => {
    expect(pick(rows, 77).map((p) => p.id)).toEqual(pick(rows, 77).map((p) => p.id))
  })

  test('consecutive days do not share prompts', () => {
    const a = new Set(pick(rows, 353).map((p) => p.id))
    expect(pick(rows, 354).some((p) => a.has(p.id))).toBe(false)
  })
})
