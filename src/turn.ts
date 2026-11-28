import { createTurnClient, keikiMessagesPrompt, type KeikiTurn } from '@onkeiki/channels'
import { channelStyle } from './format.js'
import { complete, type ChatMessage } from './model.js'
import { runTool } from './tools.js'

const instructions = `You are the assistant for Acme, a product people text on iMessage, WhatsApp, Telegram and Slack.
Answer like a person texting back. Use lookup_order when someone asks about an order. Never guess order details.`

const running = new Map<string, AbortController>()

export function cancelTurn(turnId: string) {
  running.get(turnId)?.abort()
}

export async function runTurn(turn: KeikiTurn, turnToken: string) {
  const client = createTurnClient({ turnUrl: turn.keiki.turnUrl, turnToken })
  const controller = new AbortController()
  running.set(turn.turnId, controller)
  const consumedArrivals: number[] = []
  const messages: ChatMessage[] = [
    { role: 'system', content: [instructions, channelStyle(turn.channel.channel), turn.instructions].join('\n\n') },
    ...turn.history.map(entry => ({ role: entry.role, content: entry.content }) as ChatMessage),
    { role: 'user', content: keikiMessagesPrompt(turn.messages) },
  ]
  try {
    await client.typing()
    for (let step = 0; step < 8; step++) {
      // Messages the person sent while the agent was thinking join the conversation before the next step.
      const arrivals = await client.arrivals({ after: consumedArrivals.at(-1) ?? 0 })
      for (const arrival of arrivals.ok ? arrivals.data : []) {
        messages.push({ role: 'user', content: keikiMessagesPrompt(arrival.messages) })
        consumedArrivals.push(arrival.sequence)
      }
      const reply = await complete(messages, controller.signal)
      messages.push(reply)
      if (!reply.tool_calls?.length) {
        if (reply.content) {
          const sent = await client.message(reply.content, { idempotencyKey: `${turn.turnId}:reply` })
          if (!sent.ok && sent.code !== 'turn_closed') throw new Error(`message_delivery_failed: ${sent.code}`)
        }
        break
      }
      for (const call of reply.tool_calls) {
        const result = await runTool(call.function.name, JSON.parse(call.function.arguments || '{}'))
        messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) })
      }
    }
    await client.complete({ status: 'completed', consumedArrivals })
  } catch (error) {
    await client.complete({ status: 'failed', error: error instanceof Error ? error.message : String(error), consumedArrivals })
  } finally {
    running.delete(turn.turnId)
  }
}
