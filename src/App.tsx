import { useEffect, useRef, useState } from 'react'

type Prompt = { id: number; text: string }
type Tier = 10 | 15 | 30 | 60 | 85 | 100
type Scored = {
  tier: Tier | 0
  points: number
  depth: number
  examples?: { name: string; tier: number }[]
}
type Run = { id: number; text: string; answer: string; tier: Tier | 0; points: number }

const READ_SECONDS = 3
const TYPE_SECONDS = 25

const ART = '/chars/'

const LADDER: Record<Tier, { name: string; emoji: string; img: string }> = {
  10: { name: 'NPC', emoji: '🫥', img: ART + 'npc.png' },
  15: { name: 'Skibidi Toilet', emoji: '🚽', img: ART + 'skibidi.png' },
  30: { name: 'Brr Brr Patapim', emoji: '🌲', img: ART + 'patapim.webp' },
  60: { name: 'Bombardiro Crocodilo', emoji: '✈️', img: ART + 'bombardiro.webp' },
  85: { name: 'Tralalero Tralala', emoji: '🦈', img: ART + 'tralalero.webp' },
  100: { name: 'Tung Tung Tung Sahur', emoji: '🥁', img: ART + 'tungtung.png' },
}

const TIER_LABEL: Record<Tier | 0, string> = {
  0: 'Nothing down here',
  10: 'NPC',
  15: 'Too Clever',
  30: 'Sleepwalker',
  60: 'Cursed',
  85: 'Deep Rot',
  100: 'One in a Tung',
}

const TIER_EMOJI: Record<Tier | 0, string> = {
  0: '⬛',
  10: '🫥',
  15: '🤡',
  30: '😴',
  60: '💀',
  85: '🦈',
  100: '🥁',
}

const TIER_COLOR: Record<Tier | 0, string> = {
  0: '#22385c',
  10: '#5b6b8c',
  15: '#ffce54',
  30: '#7dff9c',
  60: '#ff9f43',
  85: '#66e0ff',
  100: '#ff5ea8',
}

type Stats = { last: number; streak: number; best: number; plays: number }
const STATS_KEY = 'rotillion:stats'

function readStats(today: number): Stats | null {
  try {
    const raw = localStorage.getItem(STATS_KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as Stats
    // A streak only counts while it is still reachable: played today, or yesterday.
    if (today - s.last > 1) return { ...s, streak: 0 }
    return s
  } catch {
    return null
  }
}

function saveRun(day: number, today: number, depth: number): Stats {
  const prev = readStats(today) ?? { last: 0, streak: 0, best: 0, plays: 0 }
  // Archive runs are for practice, not for the streak.
  if (day !== today) return prev
  const next: Stats = {
    last: today,
    streak: prev.last === today ? prev.streak : prev.streak + 1,
    best: Math.max(prev.best, depth),
    plays: prev.plays + 1,
  }
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(next))
  } catch {
    /* private mode: stats just do not persist */
  }
  return next
}

async function shareRun(day: number, runs: Run[], total: number, title: string) {
  const text = `ROTILLION #${day} — ${total} m\n${runs.map((r) => TIER_EMOJI[r.tier]).join('')}\nrotillion.vercel.app`
  const blob = await drawCard(day, runs, total, title)
  const file = new File([blob], `rotillion-day-${day}.png`, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], text })
    return 'shared'
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  URL.revokeObjectURL(url)
  await navigator.clipboard?.writeText(text).catch(() => {})
  return 'downloaded'
}

function drawCard(day: number, runs: Run[], total: number, title: string): Promise<Blob> {
  const size = 1080
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  g.fillStyle = '#050a14'
  g.fillRect(0, 0, size, size)
  g.strokeStyle = 'rgba(34,56,92,0.5)'
  g.lineWidth = 2
  for (let p = 60; p < size; p += 60) {
    g.beginPath()
    g.moveTo(p, 0)
    g.lineTo(p, size)
    g.moveTo(0, p)
    g.lineTo(size, p)
    g.stroke()
  }
  g.textAlign = 'center'
  g.fillStyle = '#66e0ff'
  g.font = 'bold 96px ui-monospace, monospace'
  g.fillText('ROTILLION', 540, 190)
  g.fillStyle = '#7f93b5'
  g.font = '38px ui-monospace, monospace'
  g.fillText(`DAY ${day}`, 540, 250)
  g.fillStyle = '#e8f1ff'
  g.font = 'bold 132px ui-monospace, monospace'
  g.fillText(`${total.toLocaleString()} m`, 540, 440)
  g.fillStyle = '#ffce54'
  g.font = 'bold 50px ui-monospace, monospace'
  g.fillText(title.toUpperCase(), 540, 520)
  const box = 96
  const gap = 16
  const width = runs.length * box + (runs.length - 1) * gap
  let x = (size - width) / 2
  for (const r of runs) {
    g.fillStyle = TIER_COLOR[r.tier]
    g.fillRect(x, 600, box, box)
    x += box + gap
  }
  g.fillStyle = '#7f93b5'
  g.font = '34px ui-monospace, monospace'
  g.fillText('rotillion.vercel.app', 540, 860)
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('card failed'))), 'image/png'),
  )
}

async function postAnswer(id: number, answer: string): Promise<Scored> {
  const res = await fetch('/api/answer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, answer }),
  })
  if (!res.ok) throw new Error('answer failed')
  return res.json()
}

function Character({ tier, big }: { tier: Tier; big?: boolean }) {
  const [broken, setBroken] = useState(false)
  const c = LADDER[tier]
  return (
    <div className={'char' + (big ? ' char-big' : '')}>
      {!broken ? (
        <img src={c.img} alt={c.name} onError={() => setBroken(true)} />
      ) : (
        <span className="char-emoji">{c.emoji}</span>
      )}
      <span className="char-name">{c.name}</span>
    </div>
  )
}

export default function App() {
  const [screen, setScreen] = useState<'title' | 'play' | 'end'>('title')
  const [day, setDay] = useState(1)
  const [today, setToday] = useState(1)
  const [prompts, setPrompts] = useState<Prompt[]>([])
  const [index, setIndex] = useState(0)
  const [runs, setRuns] = useState<Run[]>([])
  const [error, setError] = useState('')
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    const asked = Number(new URLSearchParams(location.search).get('day'))
    const q = Number.isInteger(asked) && asked > 0 ? `?day=${asked}` : ''
    fetch('/api/daily' + q)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('daily failed'))))
      .then((d) => {
        setDay(d.day)
        setToday(d.today ?? d.day)
        setPrompts(d.prompts)
        setStats(readStats(d.today ?? d.day))
      })
      .catch(() => setError('Could not reach the cave. Refresh to retry.'))
  }, [])

  const depth = runs.reduce((s, r) => s + r.points * 10, 0)
  const current = prompts[index]

  function start() {
    setRuns([])
    setIndex(0)
    setScreen('play')
  }

  function record(r: Run) {
    setRuns((prev) => [...prev, r])
    if (index + 1 >= prompts.length) {
      setStats(saveRun(day, today, depth + r.points * 10))
      setScreen('end')
    } else setIndex(index + 1)
  }

  return (
    <div className="cave" style={{ ['--depth' as string]: Math.min(depth / 7000, 1), ['--drop' as string]: `${Math.min(depth / 7000, 1) * 460}px` }}>
      <div className="strata" aria-hidden />
      <div className="stalactites" aria-hidden />
      {screen !== 'title' && (
        <div className="gauge" aria-hidden>
          <div className="gauge-rail">
            <div className="gauge-fill" style={{ height: `${Math.min(depth / 7000, 1) * 100}%` }} />
          </div>
          {[0, 2000, 4000, 6000].map((m) => (
            <span key={m} className="gauge-mark" style={{ top: `${(m / 7000) * 100}%` }} />
          ))}
          <div className="gauge-dot" style={{ top: `${Math.min(depth / 7000, 1) * 100}%` }} />
        </div>
      )}
      <main className="frame">
        {screen === 'title' && (
          <section className="title">
            <img className="title-tung" src={LADDER[100].img} alt="" aria-hidden />
            <h1>ROTILLION</h1>
            <p className="tagline">Seven brainrot prompts a day. Rare answers sink you deeper.</p>
            {error ? (
              <p className="error">{error}</p>
            ) : (
              <button className="btn" onClick={start} disabled={!prompts.length}>
                Enter the cave
              </button>
            )}
            {stats && stats.streak > 0 && (
              <p className="streak" aria-label={`${stats.streak} day streak`}>
                🔥 {stats.streak} day streak · best {stats.best.toLocaleString()} m
              </p>
            )}
            <p className="fineprint">
              {day === today ? `Day ${day}` : `Archive · day ${day}`} · {prompts.length || 7} prompts ·{' '}
              {TYPE_SECONDS}s each · one in a tung is the bottom
            </p>
            {day !== today && (
              <a className="archive-link" href="/">
                Play today instead
              </a>
            )}
            <div className="ladder-preview" aria-label="Rarity ladder">
              {([10, 15, 30, 60, 85, 100] as Tier[]).map((t) => (
                <span key={t} title={LADDER[t].name}>
                  {TIER_EMOJI[t]}
                </span>
              ))}
            </div>
          </section>
        )}

        {screen === 'play' && current && (
          <section className="play">
            <header className="hud">
              <span>
                {index + 1} / {prompts.length}
              </span>
              <span className="depth-readout" key={depth}>
                {depth} m
              </span>
            </header>
            <DepthBar depth={depth} />
            <PromptCard
              key={current.id}
              prompt={current}
              onSubmit={(answer, s) =>
                record({ id: current.id, text: current.text, answer, tier: s.tier, points: s.points })
              }
            />
          </section>
        )}

        {screen === 'end' && (
          <End
            day={day}
            runs={runs}
            stats={stats}
            onShare={() => {
              const total = runs.reduce((s, r) => s + r.points * 10, 0)
              const best = runs.reduce<Tier | 0>((m, r) => (r.tier > m ? r.tier : m), 0)
              return shareRun(day, runs, total, best ? TIER_LABEL[best] : 'Plankton')
            }}
            onAgain={start}
          />
        )}
      </main>
    </div>
  )
}

function DepthBar({ depth }: { depth: number }) {
  return (
    <div className="depthbar" aria-hidden>
      <div className="depthbar-fill" style={{ width: `${Math.min(depth / 70, 100)}%` }} />
    </div>
  )
}

function PromptCard({
  prompt,
  onSubmit,
}: {
  prompt: Prompt
  onSubmit: (answer: string, s: Scored) => void
}) {
  const [phase, setPhase] = useState<'read' | 'type' | 'busy'>('read')
  const [left, setLeft] = useState(TYPE_SECONDS)
  const [answer, setAnswer] = useState('')
  const [rejects, setRejects] = useState<string[]>([])
  const [result, setResult] = useState<Scored | null>(null)
  const [sent, setSent] = useState('')
  const [checking, setChecking] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const inFlight = useRef(false)
  const settled = useRef(false)
  const pendingFinal = useRef(false)

  useEffect(() => {
    const t = setTimeout(() => {
      setPhase('type')
      inputRef.current?.focus()
    }, READ_SECONDS * 1000)
    return () => clearTimeout(t)
  }, [])

  const submitRef = useRef<(final: boolean) => void>(() => {})

  useEffect(() => {
    if (phase !== 'type') return
    const end = Date.now() + TYPE_SECONDS * 1000
    const tick = setInterval(() => {
      const remaining = Math.max(0, end - Date.now())
      setLeft(Math.ceil(remaining / 1000))
      if (remaining <= 0) {
        clearInterval(tick)
        submitRef.current(true)
      }
    }, 100)
    return () => clearInterval(tick)
  }, [phase])

  async function submit(final: boolean) {
    if (settled.current) return
    // A submit that lands mid-request is remembered instead of dropped, so the
    // clock running out during a guess still ends the round.
    if (inFlight.current) {
      if (final) pendingFinal.current = true
      return
    }
    const text = answer.trim()
    if (!final && !text) {
      inputRef.current?.focus()
      return
    }
    inFlight.current = true
    setChecking(true)
    let s: Scored
    try {
      s = await postAnswer(prompt.id, text)
    } catch {
      s = { tier: 0, points: 0, depth: 0 }
    }
    inFlight.current = false
    setChecking(false)
    const finishing = final || pendingFinal.current
    pendingFinal.current = false
    // Unknown answer: the cave did not recognise it. Keep the clock running and
    // let the player guess again instead of eating the round.
    if (!s.tier && !finishing) {
      setRejects((prev) => (text ? [...prev, text].slice(-3) : prev))
      setAnswer('')
      inputRef.current?.focus()
      return
    }
    settled.current = true
    setSent(text)
    setResult(s)
    setPhase('busy')
    setTimeout(() => onSubmit(text, s), 2000)
  }
  submitRef.current = submit

  if (result) {
    const tier = result.tier
    return (
      <div className={'reveal' + (tier ? ' reveal-hit' : '')}>
        {tier ? <Character tier={tier as Tier} big /> : <div className="miss">🕳️ The dark stays quiet.</div>}
        <div className="score-line">
          <strong>{TIER_LABEL[tier]}</strong>
          <span>{result.points ? `+${result.points} pts · ${result.depth} m` : '0 pts'}</span>
        </div>
        <div className="accepted">
          {tier ? `“${sent || '—'}” counts.` : `“${sent || 'no answer'}” — not in the cave.`}
        </div>
        {result.examples && result.examples.length > 0 && (
          <p className="examples">
            {tier ? 'Also counted' : 'Would have counted'}:{' '}
            {result.examples.map((e) => `${e.name} (${e.tier})`).join(' · ')}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="prompt">
      <p className="prompt-text">{prompt.text}</p>
      {phase === 'read' ? (
        <p className="hint">Read it…</p>
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void submit(false)
            }}
          >
            <div className="input-row">
              <input
                ref={inputRef}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="TYPE YOUR ANSWER"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                maxLength={80}
                disabled={checking}
                aria-label="Your answer"
              />
              <button className="btn btn-lock" type="submit" disabled={checking}>
                Lock
              </button>
            </div>
          </form>
          <div className="prompt-foot">
            <div className={'timer' + (left <= 5 ? ' timer-low' : '')}>
              <span>{left}s</span>
              <div className="timer-track">
                <div style={{ width: `${(left / TYPE_SECONDS) * 100}%` }} />
              </div>
            </div>
            <button className="pass" type="button" onClick={() => void submit(true)}>
              Pass
            </button>
          </div>
          {rejects.length > 0 && (
            <p className="retry" role="status">
              Not in the cave — guess again.
              <span>{rejects.join(' · ')}</span>
            </p>
          )}
        </>
      )}
    </div>
  )
}

function End({
  day,
  runs,
  stats,
  onShare,
  onAgain,
}: {
  day: number
  runs: Run[]
  stats: Stats | null
  onShare: () => Promise<string>
  onAgain: () => void
}) {
  const [shared, setShared] = useState<'' | 'shared' | 'downloaded' | 'fail'>('')
  const total = runs.reduce((s, r) => s + r.points * 10, 0)
  const best = runs.reduce<Tier | 0>((m, r) => (r.tier > m ? r.tier : m), 0)
  const title = best ? TIER_LABEL[best] : 'Plankton'

  return (
    <section className="end">
      <p className="eyebrow">Dive log · Day {day}</p>
      <h2>{total.toLocaleString()} m</h2>
      <p className="end-title">{title}</p>
      {best ? <Character tier={best} big /> : null}
      <div className="grid" aria-label="Answer tiers">
        {runs.map((r) => (
          <span key={r.id} title={TIER_LABEL[r.tier]}>
            {TIER_EMOJI[r.tier]}
          </span>
        ))}
      </div>
      <ol className="log">
        {runs.map((r) => (
          <li key={r.id}>
            <span>{r.answer || '—'}</span>
            <em>{r.points ? `${r.points} pts` : 'miss'}</em>
          </li>
        ))}
      </ol>
      <div className="actions">
        <button
          className="btn"
          onClick={() =>
            onShare()
              .then((s) => setShared(s === 'shared' ? 'shared' : 'downloaded'))
              .catch(() => setShared('fail'))
          }
        >
          {shared === 'shared'
            ? 'Shared'
            : shared === 'downloaded'
              ? 'Saved'
              : shared === 'fail'
                ? 'Share failed'
                : 'Share card'}
        </button>
        <button className="btn btn-ghost" onClick={onAgain}>
          Dive again
        </button>
      </div>
      {stats && stats.plays > 1 && (
        <p className="fineprint">
          {stats.plays} dives · best {stats.best.toLocaleString()} m
        </p>
      )}
      <p className="fineprint">A new set drops at midnight UTC.</p>
    </section>
  )
}
