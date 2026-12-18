import { createKeiki } from '@onkeiki/agents'
import { imessage, slack, telegram, whatsapp, type DeploymentChannelSpec } from '@onkeiki/agents/channels'

// Registers this app as an external-harness agent with one iMessage line plus the channels you configured.
const required = (name: string) => process.env[name] || (console.error(`${name} is required`), process.exit(1))
const apiKey = required('KEIKI_API_KEY')
const baseUrl = process.env.KEIKI_BASE_URL ?? 'https://onkeiki.com'
const env = process.env

const channels: DeploymentChannelSpec[] = [imessage({ lines: 1 })]
if (env.TELEGRAM_BOT_TOKEN) channels.push(telegram({ botToken: env.TELEGRAM_BOT_TOKEN }))
if (env.SLACK_BOT_TOKEN && env.SLACK_SIGNING_SECRET)
  channels.push(slack({ botToken: env.SLACK_BOT_TOKEN, signingSecret: env.SLACK_SIGNING_SECRET }))
if (env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_APP_SECRET && env.WHATSAPP_VERIFY_TOKEN)
  channels.push(
    whatsapp({
      accessToken: env.WHATSAPP_ACCESS_TOKEN,
      phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID,
      appSecret: env.WHATSAPP_APP_SECRET,
      verifyToken: env.WHATSAPP_VERIFY_TOKEN,
    }),
  )

const agent = createKeiki({
  id: env.KEIKI_EXTERNAL_REF || 'multi-channel-agent',
  name: env.KEIKI_AGENT_NAME || 'Multi-channel agent',
  apiKey,
  baseUrl,
  harness: 'external',
  harnessConfig: { mode: 'push', dispatchUrl: required('DISPATCH_URL') },
  channels,
})
const { deployment, created, channels: results } = await agent.deploy()

console.log(`${created ? 'Created' : 'Updated'} agent ${deployment.agent.id} -> ${deployment.agent.dispatch?.dispatchUrl}`)
for (const result of results)
  console.log(`  ${result.type}: ${result.status}${result.phoneNumber ? ` ${result.phoneNumber}` : ''}${result.checkoutUrl ? ` (finish checkout: ${result.checkoutUrl})` : ''}${result.error ? ` (${result.error})` : ''}`)

if (!env.KEIKI_SIGNING_SECRET) {
  // Shown once. Rotating it later stops servers that still use the old value.
  const response = await fetch(`${baseUrl}/api/v1/developer/agents/${deployment.agent.id}/harness/signing-secret`, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}` },
  })
  if (!response.ok) throw new Error(`Could not create a signing secret: ${response.status}`)
  const { signingSecret } = (await response.json()) as { signingSecret: string }
  console.log(`\nSet KEIKI_SIGNING_SECRET=${signingSecret} on your server, then redeploy it.`)
}
