import { useEffect, useRef, useState } from 'react'

type Prompt = { id: number; text: string }
type Tier = 10 | 15 | 30 | 60 | 85 | 100
type Scored = { tier: Tier | 0; points: number; depth: number }
type Run = { id: number; text: string; answer: string; tier: Tier | 0; points: number }

const READ_SECONDS = 3
const TYPE_SECONDS = 25

const ART = 'https://raw.githubusercontent.com/performativechud/rotillion/main/public/chars/'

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
  const [prompts, setPrompts] = useState<Prompt[]>([])
  const [index, setIndex] = useState(0)
  const [runs, setRuns] = useState<Run[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/daily')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('daily failed'))))
      .then((d) => {
        setDay(d.day)
        setPrompts(d.prompts)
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
    if (index + 1 >= prompts.length) setScreen('end')
    else setIndex(index + 1)
  }

  return (
    <div className="cave" style={{ ['--depth' as string]: Math.min(depth / 7000, 1) }}>
      <div className="stalactites" aria-hidden />
      <main className="frame">
        {screen === 'title' && (
          <section className="title">
            <h1>ROTILLION</h1>
            <p className="tagline">Seven brainrot prompts a day. Rarer answers sink deeper.</p>
            {error ? (
              <p className="error">{error}</p>
            ) : (
              <button className="btn" onClick={start} disabled={!prompts.length}>
                Enter the cave
              </button>
            )}
            <p className="fineprint">
              Day {day} · {prompts.length || 7} prompts · {TYPE_SECONDS}s each · one in a tung is the bottom
            </p>
          </section>
        )}

        {screen === 'play' && current && (
          <section className="play">
            <header className="hud">
              <span>
                {index + 1} / {prompts.length}
              </span>
              <span className="depth-readout">{depth} m</span>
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
            onShare={() => {
              const total = runs.reduce((s, r) => s + r.points * 10, 0)
              const grid = runs.map((r) => TIER_EMOJI[r.tier]).join('')
              const text = `ROTILLION #${day} — ${total} m\n${grid}\nrotillion.vercel.app`
              return navigator.clipboard?.writeText(text) ?? Promise.reject()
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
  const [scored, setScored] = useState<Scored | null>(null)
  const [sent, setSent] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const done = useRef(false)

  useEffect(() => {
    const t = setTimeout(() => {
      setPhase('type')
      inputRef.current?.focus()
    }, READ_SECONDS * 1000)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (phase !== 'type') return
    const end = Date.now() + TYPE_SECONDS * 1000
    const tick = setInterval(() => {
      const remaining = Math.max(0, end - Date.now())
      setLeft(Math.ceil(remaining / 1000))
      if (remaining <= 0) {
        clearInterval(tick)
        void submit()
      }
    }, 100)
    return () => clearInterval(tick)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  async function submit() {
    if (done.current) return
    done.current = true
    const text = answer
    setSent(text)
    setPhase('busy')
    const s = await postAnswer(prompt.id, text).catch(() => ({ tier: 0, points: 0, depth: 0 }) as Scored)
    setScored(s)
    setTimeout(() => onSubmit(text.trim(), s), 2200)
  }

  if (scored) {
    const tier = scored.tier
    return (
      <div className={'reveal' + (tier ? ' reveal-hit' : '')}>
        {tier ? <Character tier={tier as Tier} big /> : <div className="miss">The dark stays quiet.</div>}
        <div className="score-line">
          <strong>{TIER_LABEL[tier]}</strong>
          <span>{scored.points ? `+${scored.points} pts · ${scored.depth} m` : '0 pts'}</span>
        </div>
        {tier && <div className="accepted">“{sent.trim() || '—'}” counts.</div>}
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
              void submit()
            }}
          >
            <input
              ref={inputRef}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Type your answer…"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              maxLength={80}
              disabled={phase === 'busy'}
              aria-label="Your answer"
            />
          </form>
          <div className={'timer' + (left <= 5 ? ' timer-low' : '')}>
            <span>{left}s</span>
            <div className="timer-track">
              <div style={{ width: `${(left / TYPE_SECONDS) * 100}%` }} />
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function End({
  day,
  runs,
  onShare,
  onAgain,
}: {
  day: number
  runs: Run[]
  onShare: () => Promise<void>
  onAgain: () => void
}) {
  const [copied, setCopied] = useState<'' | 'ok' | 'fail'>('')
  const total = runs.reduce((s, r) => s + r.points * 10, 0)
  const best = runs.reduce<Tier | 0>((m, r) => (r.tier > m ? r.tier : m), 0)
  const title = total >= 4500 ? 'One in a Tung' : total >= 2500 ? 'Deep Rot' : total >= 1200 ? 'Cursed' : total > 0 ? 'Sleepwalker' : 'Plankton'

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
              .then(() => setCopied('ok'))
              .catch(() => setCopied('fail'))
          }
        >
          {copied === 'ok' ? 'Copied' : copied === 'fail' ? 'Copy failed' : 'Copy result'}
        </button>
        <button className="btn btn-ghost" onClick={onAgain}>
          Dive again
        </button>
      </div>
      <p className="fineprint">A new set drops at midnight UTC.</p>
    </section>
  )
}
