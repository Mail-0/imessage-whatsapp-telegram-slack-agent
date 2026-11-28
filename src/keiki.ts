import { serve } from '@hono/node-server'
import { KeikiSignatureError, verifyKeikiRequest } from '@onkeiki/channels'
import { Hono } from 'hono'
import { cancelTurn, runTurn } from './turn.js'

const app = new Hono()

app.get('/', c => c.text('One agent on iMessage, WhatsApp, Telegram and Slack. Keiki posts turns to /keiki/turn.'))

// Keiki POSTs one signed turn per inbound message, whatever channel it came from.
app.post('/keiki/turn', async c => {
  const signingSecret = process.env.KEIKI_SIGNING_SECRET
  if (!signingSecret) return c.json({ error: 'KEIKI_SIGNING_SECRET is not set' }, 500)
  let request
  try {
    request = verifyKeikiRequest({ rawBody: await c.req.text(), headers: c.req.raw.headers }, { signingSecret })
  } catch (error) {
    if (error instanceof KeikiSignatureError) return c.json({ error: error.code }, 401)
    throw error
  }
  if (request.kind === 'turn') {
    // Acknowledge right away; the turn keeps running on this long-lived server.
    void runTurn(request.turn, request.turnToken)
    return c.body(null, 202)
  }
  if (request.kind === 'cancelled') cancelTurn(request.cancelled.turnId)
  // Arrivals are pulled between model steps in turn.ts; reactions and consent events need no reply.
  return c.body(null, 204)
})

const port = Number(process.env.PORT ?? 8789)
serve({ fetch: app.fetch, port }, () => console.log(`Listening on http://localhost:${port}/keiki/turn`))
