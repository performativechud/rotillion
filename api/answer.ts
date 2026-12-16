import { score } from '../server/game'

export default function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const { id, answer } = req.body ?? {}
  if (typeof id !== 'number' || typeof answer !== 'string')
    return res.status(400).json({ error: 'id and answer required' })
  res.setHeader('Cache-Control', 'no-store')
  return res.status(200).json(score(id, answer))
}
