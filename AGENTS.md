# Working on this repo

This is a public starter: a Hono server that answers iMessage, WhatsApp, Telegram and Slack conversations through the Keiki external harness, plus a deploy script that registers those channels.

- Use only real `@onkeiki/*` exports. Check the package's types in `node_modules/@onkeiki/*` before using an API.
- Agent tools are channel-neutral (`lookup_order`, `check_availability`), never named after a channel (`imessage_*`, `slack_*`, `telegram_*`, `whatsapp_*`). Channel differences belong in `src/format.ts`, keyed on `turn.channel.channel`.
- Secrets live only in environment variables. `.env` and `.env*.local` stay gitignored; `.env.example` lists every variable with no values.
- Keep the app small and readable: one file per concern, no frameworks beyond Hono and the `@onkeiki/*` packages.
- README claims must match the code. Update the README in the same commit as the code it describes.
- Copy follows Keiki positioning: "Put your product in iMessage". Say "your product", not "your company" or "business". Don't name competitors, write comparison copy, or make unconfirmed claims.
- Before pushing, run `npm run typecheck` and `npm run build`.
