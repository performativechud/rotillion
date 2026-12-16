import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import daily from './api/daily'
import answer from './api/answer'

// Serves the Vercel functions during `vite dev` so `bun run dev` needs no login.
function apiPlugin(): Plugin {
  const routes: Record<string, (req: any, res: any) => void> = {
    '/api/daily': daily,
    '/api/answer': answer,
  }
  return {
    name: 'rotillion-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url || '').split('?')[0]
        const handler = routes[path]
        if (!handler) return next()
        const r = res as any
        r.status = (code: number) => ((r.statusCode = code), r)
        r.json = (data: unknown) => {
          r.setHeader('Content-Type', 'application/json')
          r.end(JSON.stringify(data))
        }
        let body = ''
        req.on('data', (c) => (body += c))
        req.on('end', () => {
          try {
            ;(req as any).body = body ? JSON.parse(body) : {}
          } catch {
            r.status(400).json({ error: 'bad json' })
            return
          }
          ;(req as any).query = Object.fromEntries(new URL(req.url!, 'http://x').searchParams)
          Promise.resolve(handler(req, r)).catch((e) => {
            if (!r.writableEnded) r.status(500).json({ error: String(e) })
          })
        })
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), apiPlugin()],
})
