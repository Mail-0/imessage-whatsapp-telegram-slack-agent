# One AI agent on iMessage, WhatsApp, Telegram and Slack
Put your product in iMessage with Keiki and answer WhatsApp, Telegram and Slack from the same self-hosted TypeScript handler. Your code, your model, your servers. Keiki only handles the channels.

**Text it now:** text `K-XXXX` to the Keiki test line: [sms:+1XXXXXXXXXX?&body=K-XXXX](sms:+1XXXXXXXXXX?&body=K-XXXX)

<!-- YouTube demo: replace VIDEO_ID once the clip is uploaded -->
[![Demo: one agent answering on iMessage, WhatsApp, Telegram and Slack](https://img.youtube.com/vi/VIDEO_ID/maxresdefault.jpg)](https://www.youtube.com/watch?v=VIDEO_ID)

Template page: [onkeiki.com/templates/imessage-whatsapp-telegram-slack-agent](https://onkeiki.com/templates/imessage-whatsapp-telegram-slack-agent?ref=gh-imessage-whatsapp-telegram-slack-agent) · Guide: [How do I run one AI agent on iMessage, WhatsApp, Telegram and Slack?](https://onkeiki.com/content/how-do-i-run-one-ai-agent-on-imessage-whatsapp-telegram-and-slack?ref=gh-imessage-whatsapp-telegram-slack-agent) · Docs: [External harness](https://onkeiki.com/docs/external-harness)

## Deploy

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Mail-0/imessage-whatsapp-telegram-slack-agent)

The button reads [`render.yaml`](render.yaml), builds the Hono server and asks for `OPENAI_API_KEY`. Any host that runs a long-lived Node process works the same way. Once it is live, register it with Keiki. Fill in an organization-wide `KEIKI_API_KEY` with the `deployments:write` and `agents:write` scopes and the channel tokens you have in `.env`, then run:

```sh
DISPATCH_URL=https://your-app.example.com/keiki/turn npm run deploy:keiki
```

[`scripts/deploy.ts`](scripts/deploy.ts) calls `createKeiki().deploy()` with the external harness, `imessage({ lines: 1 })`, and `telegram()`, `slack()`, or `whatsapp()` builders from `@onkeiki/agents/channels` for each set of tokens it finds. If it prints a checkout link for the iMessage line, finish checkout to activate the line. With `KEIKI_SIGNING_SECRET` empty it creates the agent's signing secret and prints it once: copy it into your host's environment and redeploy. Run the script again with the same `KEIKI_EXTERNAL_REF` to add channels later; it updates the same agent.

For iMessage only, `npx @onkeiki/cli init --framework ai-sdk --target hono --skip-install --dispatch-url https://your-app.example.com/keiki/turn` does the same setup. Use one or the other: each registers its own agent, and the server accepts turns only from the agent whose signing secret it has.

Run it locally:

```sh
cp .env.example .env         # add OPENAI_API_KEY
npm install
npm run dev                  # http://localhost:8789/keiki/turn
npx @onkeiki/cli dev --port 8789   # public tunnel URL for DISPATCH_URL
```

## The code

Every channel arrives at one route, [`src/keiki.ts`](src/keiki.ts). The turn loop in [`src/turn.ts`](src/turn.ts) reads `turn.channel.channel` to pick the reply style, calls your model and sends the answer back through Keiki:

```ts
const request = verifyKeikiRequest({ rawBody: await c.req.text(), headers: c.req.raw.headers }, { signingSecret })
if (request.kind === 'turn') void runTurn(request.turn, request.turnToken)

// src/turn.ts
const client = createTurnClient({ turnUrl: turn.keiki.turnUrl, turnToken })
const messages = [
  { role: 'system', content: [instructions, channelStyle(turn.channel.channel), turn.instructions].join('\n\n') },
  { role: 'user', content: keikiMessagesPrompt(turn.messages) },
]
const reply = await complete(messages, controller.signal)
await client.message(reply.content, { idempotencyKey: `${turn.turnId}:reply` })
await client.complete({ status: 'completed', consumedArrivals })
```

| File | What it does |
|---|---|
| [`src/keiki.ts`](src/keiki.ts) | Hono server. Verifies each signed request, rejects unsigned ones with `401`, starts or cancels turns |
| [`src/turn.ts`](src/turn.ts) | The turn loop: typing, mid-turn arrivals, tool calls, the reply and `complete` |
| [`src/format.ts`](src/format.ts) | One reply style per value of `turn.channel.channel` (`sms`, `whatsapp`, `telegram`, `slack`) |
| [`src/model.ts`](src/model.ts) | A `fetch` call to any OpenAI-compatible Chat Completions endpoint |
| [`src/tools.ts`](src/tools.ts) | Your tools. `lookup_order` is a stub to replace with your API |
| [`scripts/deploy.ts`](scripts/deploy.ts) | Registers the agent, the iMessage line and the other channels with `createKeiki` and `@onkeiki/agents/channels` |

## How it works

1. Someone writes to your agent on iMessage, WhatsApp, Telegram or Slack.
2. Keiki receives it on that channel and POSTs one signed `keiki.turn` to `/keiki/turn`. The payload looks the same on every channel; only `turn.channel` differs.
3. `verifyKeikiRequest` from [`@onkeiki/channels`](https://www.npmjs.com/package/@onkeiki/channels) checks the `Keiki-Signature` HMAC against the raw body. The route answers `202` straight away and keeps working on the turn.
4. `runTurn` builds the prompt with `keikiMessagesPrompt`, adds the style for `turn.channel.channel` and calls your model. Tool calls run on your server. Messages sent while the model is thinking are pulled in with `client.arrivals()` before the next step.
5. `client.message()` hands the reply to Keiki, which delivers it natively: a blue bubble on iMessage, a WhatsApp message, a Telegram message, a Slack thread reply. `client.complete()` closes the turn and Keiki records it in the inbox.

## FAQ

### How do I run one AI agent on iMessage, WhatsApp, Telegram and Slack?
Deploy this server and run `npm run deploy:keiki` with your channel tokens. It registers one external-harness agent pointed at `/keiki/turn`, gives it an iMessage line, connects the WhatsApp number, Telegram bot and Slack app, and prints the signing secret your server needs. Every message on any of those channels lands in the same `runTurn` function.

### How does the agent know which channel a message came from?
Each turn carries `turn.channel.channel`. iMessage and SMS lines report `sms`; the others report `whatsapp`, `telegram` and `slack`. `src/format.ts` maps each value to a short style note, so Slack replies can use mrkdwn while iMessage replies stay plain text. Extra fields such as `turn.channel.threadTs` on Slack are there if your logic needs them.

### Which channel credentials does the deploy script need?
None for iMessage: `imessage({ lines: 1 })` asks Keiki for a line. Telegram needs `TELEGRAM_BOT_TOKEN` from BotFather. Slack needs the app's `SLACK_BOT_TOKEN` and `SLACK_SIGNING_SECRET`. WhatsApp needs the Cloud API access token, phone number ID, app secret and a verify token you choose. A channel without its tokens is left out of the deploy.

### Does my model key or system prompt leave my server?
No. `src/model.ts` calls the model from your process with your key, and the prompt is built there. Keiki sends the conversation in and takes the finished reply out.

### Can I use a model other than OpenAI?
Yes. Set `OPENAI_BASE_URL` and `OPENAI_MODEL` to any provider that speaks the Chat Completions format, or replace the body of `complete()` with your own SDK call. The rest of the loop only needs a reply with `content` and optional `tool_calls`.

### Why does it run on a long-lived Node server?
The route acknowledges Keiki with `202` before the model finishes, then keeps the turn running in the same process. A server that stays up makes that simple. On a serverless host, keep the work alive after the response with your platform's equivalent of `waitUntil`.

## Links

- Template page: [onkeiki.com/templates/imessage-whatsapp-telegram-slack-agent](https://onkeiki.com/templates/imessage-whatsapp-telegram-slack-agent?ref=gh-imessage-whatsapp-telegram-slack-agent)
- Guide: [How do I run one AI agent on iMessage, WhatsApp, Telegram and Slack?](https://onkeiki.com/content/how-do-i-run-one-ai-agent-on-imessage-whatsapp-telegram-and-slack?ref=gh-imessage-whatsapp-telegram-slack-agent)
- Docs: [External harness](https://onkeiki.com/docs/external-harness), [Partner deployments](https://onkeiki.com/docs/partner-deployments), [Channels](https://onkeiki.com/docs/channels), [CLI](https://onkeiki.com/docs/cli)
- Starter with Next.js and the Vercel AI SDK: [Mail-0/imessage-ai-sdk-starter](https://github.com/Mail-0/imessage-ai-sdk-starter)

## License

MIT
