import { createCloudClient, type CloudAgentConfig } from '@onkeiki/agents/cloud'

// Registers this app as an external-harness agent with one iMessage line plus the channels you configured.
const required = (name: string) => process.env[name] || (console.error(`${name} is required`), process.exit(1))
const apiKey = required('KEIKI_API_KEY')
const baseUrl = process.env.KEIKI_BASE_URL ?? 'https://onkeiki.com'
const env = process.env

const channels: NonNullable<CloudAgentConfig['channels']> = []
if (env.TELEGRAM_BOT_TOKEN) channels.push({ type: 'telegram', bot_token: env.TELEGRAM_BOT_TOKEN })
if (env.SLACK_BOT_TOKEN && env.SLACK_SIGNING_SECRET)
  channels.push({ type: 'slack', bot_token: env.SLACK_BOT_TOKEN, signing_secret: env.SLACK_SIGNING_SECRET })
if (env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_APP_SECRET && env.WHATSAPP_VERIFY_TOKEN)
  channels.push({
    type: 'whatsapp',
    access_token: env.WHATSAPP_ACCESS_TOKEN,
    phone_number_id: env.WHATSAPP_PHONE_NUMBER_ID,
    app_secret: env.WHATSAPP_APP_SECRET,
    verify_token: env.WHATSAPP_VERIFY_TOKEN,
  })

const cloud = createCloudClient({ apiKey, baseUrl })
const { deployment, created, channels: results } = await cloud.deploy({
  externalRef: env.KEIKI_EXTERNAL_REF || 'multi-channel-agent',
  agent: {
    name: env.KEIKI_AGENT_NAME || 'Multi-channel agent',
    harness: 'external',
    harness_config: { mode: 'push', dispatchUrl: required('DISPATCH_URL') },
  },
  imessageLines: 1,
  channels,
})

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
