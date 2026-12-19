import { describe, expect, test } from 'bun:test'
import { normalize as bankNormalize } from '../data/types'
import { normalize as apiNormalize, scoreAnswer } from '../api/answer'

const chars: Record<string, number> = {
  'tralalero tralala': 60,
  'tralalero': 60,
  sahur: 100,
  'huggy wuggy': 60,
}

describe('scoreAnswer', () => {
  test('exact name scores its tier', () => {
    expect(scoreAnswer(chars, 'tralalero tralala')).toBe(60)
  })

  test('alias scores its tier', () => {
    expect(scoreAnswer(chars, 'Sahur')).toBe(100)
  })

  test('unknown answer scores nothing', () => {
    expect(scoreAnswer(chars, 'fortnite')).toBe(0)
    expect(scoreAnswer(chars, '   ')).toBe(0)
  })

  test('short name does not match inside a longer word', () => {
    expect(scoreAnswer({ gg: 10, cap: 10 }, 'aggro')).toBe(0)
    expect(scoreAnswer({ gg: 10, cap: 10 }, 'capitalism')).toBe(0)
  })

  test('partial name matches on a word boundary', () => {
    expect(scoreAnswer(chars, 'tralalero')).toBe(60)
    expect(scoreAnswer(chars, 'the huggy wuggy')).toBe(60)
  })

  test('answers from other prompts do not count', () => {
    const soundPrompt: Record<string, number> = { 'mii channel theme': 85, 'vine boom': 60 }
    expect(scoreAnswer(soundPrompt, 'sahur')).toBe(0)
  })

  test('scoring does not depend on capitalisation or punctuation', () => {
    expect(scoreAnswer(chars, 'Huggy-Wuggy!')).toBe(60)
  })

  test('one typo still scores', () => {
    expect(scoreAnswer(chars, 'huggy wugy')).toBe(60)
    expect(scoreAnswer({ 'bombardiro crocodilo': 60 }, 'bombardiro crocadilo')).toBe(60)
  })

  test('reordered words still score', () => {
    expect(scoreAnswer({ 'tung tung tung sahur': 100 }, 'sahur tung tung tung')).toBe(100)
  })

  test('two typos in a long name still score', () => {
    expect(scoreAnswer({ 'bombardiro crocodilo': 60 }, 'bombardiro crocodylo')).toBe(60)
  })

  test('a different word does not score', () => {
    expect(scoreAnswer({ 'huggy wuggy': 60 }, 'huggy duggy')).toBe(0)
    expect(scoreAnswer({ 'siren head': 60 }, 'siren hand')).toBe(0)
  })
})

describe('normalize copies', () => {
  const corpus = ['Tung Tung Tung Sahur', 'Skibidi Toilet!', '  the tralalero  ', 'BRR BRR PATAPIM', 'café', 'x', '']
  test('api copy and bank copy agree', () => {
    for (const raw of corpus) expect(apiNormalize(raw)).toBe(bankNormalize(raw))
  })
})
