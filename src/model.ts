import { toolDefinitions } from './tools.js'

// Any OpenAI-compatible Chat Completions endpoint works: set OPENAI_BASE_URL to switch providers.
const baseUrl = process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1'
const model = process.env.OPENAI_MODEL ?? 'gpt-4.1-mini'

export type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string }
export type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } }

export async function complete(messages: ChatMessage[], signal: AbortSignal) {
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model, messages, tools: toolDefinitions }),
    signal,
  })
  if (!response.ok) throw new Error(`Model request failed: ${response.status} ${await response.text()}`)
  const body = (await response.json()) as { choices: Array<{ message: Extract<ChatMessage, { role: 'assistant' }> }> }
  const message = body.choices[0]?.message
  if (!message) throw new Error('Model returned no choices')
  return message
}
