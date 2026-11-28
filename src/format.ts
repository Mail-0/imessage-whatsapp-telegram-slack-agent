// turn.channel.channel says where the message came from. iMessage and SMS lines report `sms`.
const styles: Record<string, string> = {
  sms: 'You are on iMessage. Plain text only, no markdown. Keep it to one to three short bubbles; a blank line starts a new bubble.',
  whatsapp: 'You are on WhatsApp. Plain text, short paragraphs. Use *bold* sparingly, never headings or markdown links.',
  telegram: 'You are on Telegram. Plain text, short paragraphs, no headings or tables.',
  slack: 'You are in Slack. Use Slack mrkdwn: *bold*, short bullet lists and <https://example.com|labelled links>. Stay brief.',
}

export function channelStyle(channel: string): string {
  return styles[channel] ?? 'Reply in short plain text.'
}
