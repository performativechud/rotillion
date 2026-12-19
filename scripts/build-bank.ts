import { entities } from '../data/entities'
import { normalize, type Entity, type Kind, type Prompt, type Tier } from '../data/types'
import { writeFileSync } from 'node:fs'

const KIND_LABEL: Record<Kind, string> = {
  char: 'brainrot character',
  slang: 'brainrot slang term',
  sound: 'brainrot sound',
  dance: 'brainrot dance',
  food: 'brainrot food or drink',
  object: 'object from brainrot videos',
  game: 'game played by brainrot kids',
  person: 'internet personality',
}

const TRAIT_PHRASE: Record<string, string> = {
  wood: 'is made of wood',
  metal: 'is made of metal',
  rubber: 'is made of rubber',
  stone: 'is made of stone',
  plastic: 'is made of plastic',
  glass: 'is made of glass',
  toy: 'is a toy',
  weapon: 'carries a weapon',
  fly: 'can fly',
  wings: 'has wings',
  water: 'lives in or near water',
  animal: 'is an animal',
  plant: 'involves a plant',
  food: 'involves food',
  fruit: 'involves fruit',
  coffee: 'involves coffee',
  drum: 'involves a drum',
  night: 'appears at night',
  loud: 'is loud',
  scary: 'is scary',
  bathroom: 'lives in a bathroom',
  screen: 'has a screen',
  camera: 'involves a camera',
  speaker: 'involves a speaker',
  legs: 'has legs',
  shoes: 'wears shoes',
  hat: 'wears a hat',
  nose: 'has a big nose',
  eyes: 'has visible eyes',
  face: 'has a face',
  big: 'is very big',
  fat: 'is fat',
  tall: 'is very tall',
  small: 'is small',
  round: 'is round',
  yellow: 'is yellow',
  green: 'is green',
  purple: 'is purple',
  blue: 'is blue',
  red: 'is red',
  pink: 'is pink',
  black: 'is black',
  white: 'is white',
  brown: 'is brown',
  italian: 'has an Italian name',
  indonesian: 'has an Indonesian name',
  portuguese: 'has a Portuguese name',
  repeated: 'has a word repeated in its name',
  internet: 'comes from the internet',
  music: 'involves music',
  game: 'comes from a video game',
  drink: 'is a drink',
  cold: 'is served cold or feels cold',
  warm: 'is served warm',
  sweet: 'is sweet',
  fastfood: 'comes from a fast food place',
  time: 'tells the time',
  space: 'comes from space',
  sport: 'involves sport',
  streamer: 'is a streamer',
  youtube: 'is a YouTuber',
  male: 'is male',
  female: 'is female',
  human: 'is human or human-like',
  fast: 'is fast',
  old: 'is from before 2020',
  pasta: 'involves pasta',
  money: 'involves money',
  video: 'comes from short-form video',
  action: 'is an action',
  mind: 'is about the mind',
  opinion: 'is used to judge something',
  love: 'is about love or crushes',
  person: 'describes a person',
}

const out: Prompt[] = []
const seenText = new Set<string>()

function add(text: string, hits: Entity[]) {
  if (hits.length < 3 || seenText.has(text)) return
  const answers: Record<string, Tier> = {}
  for (const e of hits) {
    answers[normalize(e.n)] = e.tier
    for (const alias of e.a ?? []) answers[normalize(alias)] = e.tier
  }
  if (Object.keys(answers).length < 3) return
  seenText.add(text)
  out.push({ id: out.length, text, answers })
}

const kinds = Object.keys(KIND_LABEL) as Kind[]
const letters = 'abcdefghijklmnopqrstuvwxyz'.split('')
const traits = Object.keys(TRAIT_PHRASE)

for (const k of kinds) {
  const pool = entities.filter((e) => e.k === k)
  if (pool.length < 4) continue
  const label = KIND_LABEL[k]

  // single traits
  for (const trait of traits) {
    add(`Name a ${label} that ${TRAIT_PHRASE[trait]}.`, pool.filter((e) => e.t.includes(trait)))
  }

  // two traits
  for (let i = 0; i < traits.length; i++) {
    for (let j = i + 1; j < traits.length; j++) {
      // "comes from the internet and comes from short-form video" reads badly
      if (TRAIT_PHRASE[traits[i]].split(' ')[0] === TRAIT_PHRASE[traits[j]].split(' ')[0]) continue
      const hits = pool.filter((e) => e.t.includes(traits[i]) && e.t.includes(traits[j]))
      if (hits.length >= 3)
        add(`Name a ${label} that ${TRAIT_PHRASE[traits[i]]} and ${TRAIT_PHRASE[traits[j]]}.`, hits)
    }
  }

  // name shape
  for (const letter of letters) {
    add(
      `Name a ${label} whose name contains the letter "${letter.toUpperCase()}".`,
      pool.filter((e) => normalize(e.n).includes(letter)),
    )
    const starts = pool.filter((e) => normalize(e.n).startsWith(letter))
    if (starts.length >= 2)
      add(`Name a ${label} whose name starts with the letter "${letter.toUpperCase()}".`, starts)
    const ends = pool.filter((e) => normalize(e.n).endsWith(letter))
    if (ends.length >= 2)
      add(`Name a ${label} whose name ends with the letter "${letter.toUpperCase()}".`, ends)
  }

  for (let len = 4; len <= 14; len++) {
    const exact = pool.filter((e) => normalize(e.n).replace(/ /g, '').length === len)
    add(`Name a ${label} whose name has exactly ${len} letters.`, exact)
  }
  for (const words of [1, 2, 3, 4]) {
    const exact = pool.filter((e) => normalize(e.n).split(' ').length === words)
    add(
      `Name a ${label} whose name is ${words === 1 ? 'one word' : words === 2 ? 'two words' : words === 3 ? 'three words' : 'four words'} long.`,
      exact,
    )
  }
  add(
    `Name a ${label} whose name repeats a letter side by side.`,
    pool.filter((e) => /(.)\1/.test(normalize(e.n))),
  )
  add(
    `Name a ${label} whose name has more than three vowels.`,
    pool.filter((e) => (normalize(e.n).match(/[aeiou]/g) ?? []).length > 3),
  )

  // trait + letter
  for (const trait of traits) {
    const tagged = pool.filter((e) => e.t.includes(trait))
    if (tagged.length < 6) continue
    for (const letter of letters) {
      const hits = tagged.filter((e) => normalize(e.n).includes(letter))
      if (hits.length >= 3)
        add(
          `Name a ${label} that ${TRAIT_PHRASE[trait]} and whose name contains the letter "${letter.toUpperCase()}".`,
          hits,
        )
    }
  }

  // letters + length
  for (const letter of letters) {
    for (let len = 4; len <= 13; len++) {
      const hits = pool.filter(
        (e) =>
          normalize(e.n).includes(letter) && normalize(e.n).replace(/ /g, '').length === len,
      )
      if (hits.length >= 3)
        add(
          `Name a ${label} whose name contains the letter "${letter.toUpperCase()}" and has exactly ${len} letters.`,
          hits,
        )
    }
    for (const words of [1, 2, 3]) {
      const hits = pool.filter(
        (e) => normalize(e.n).includes(letter) && normalize(e.n).split(' ').length === words,
      )
      if (hits.length >= 3)
        add(
          `Name a ${label} whose name contains the letter "${letter.toUpperCase()}" and is ${
            words === 1 ? 'one word' : words === 2 ? 'two words' : 'three words'
          } long.`,
          hits,
        )
    }
  }

  // trait + length / word count
  for (const trait of traits) {
    const tagged = pool.filter((e) => e.t.includes(trait))
    if (tagged.length < 6) continue
    for (let len = 5; len <= 12; len++) {
      const hits = tagged.filter((e) => normalize(e.n).replace(/ /g, '').length === len)
      if (hits.length >= 3)
        add(
          `Name a ${label} that ${TRAIT_PHRASE[trait]} and whose name has exactly ${len} letters.`,
          hits,
        )
    }
    for (const words of [1, 2, 3]) {
      const hits = tagged.filter((e) => normalize(e.n).split(' ').length === words)
      if (hits.length >= 3)
        add(
          `Name a ${label} that ${TRAIT_PHRASE[trait]} and whose name is ${
            words === 1 ? 'one word' : words === 2 ? 'two words' : 'three words'
          } long.`,
          hits,
        )
    }
  }
}

// deterministic shuffle so a day's 7 prompts are varied, not seven near-identical rows
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rng = mulberry32(20260715)
for (let i = out.length - 1; i > 0; i--) {
  const j = Math.floor(rng() * (i + 1))
  ;[out[i], out[j]] = [out[j], out[i]]
}
out.forEach((p, i) => (p.id = i))

writeFileSync(new URL('../data/bank.json', import.meta.url), JSON.stringify(out))
const top = out.map((p) => Math.max(...Object.values(p.answers)))
console.log(
  `bank: ${out.length} prompts | ${top.filter((t) => t === 100).length} with a 100 | ${(out.length / 7).toFixed(0)} days | ${entities.length} entities`,
)
