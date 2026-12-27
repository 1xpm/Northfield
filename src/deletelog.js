const { ContainerBuilder, MessageFlags, TextDisplayBuilder } = require('discord.js');
const config = require('./config');
const db = require('./db');
const theme = require('./theme');

const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 3)}...` : text);
const quote = (text) => text.split('\n').map((line) => `> ${line}`).join('\n');
const unix = (ms) => Math.floor(ms / 1000);

// Never logged: the counting channel, the log channel itself, and tickets (they can hold private reports).
async function skipChannel(channelId) {
  if (channelId === config.countingChannel || channelId === config.deleteLogChannel) return true;
  const [ticket] = await db.query('SELECT 1 FROM tickets WHERE channel_id=$1', [channelId]);
  return Boolean(ticket);
}

// A message can only be shown if the bot saw it before it was deleted, so it needs a known author.
const shown = (m) => m.guildId === config.guildId && m.author && !m.author.bot;

async function send(client, lines) {
  const box = new ContainerBuilder().setAccentColor(theme.color());
  box.addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')));
  const channel = await client.channels.fetch(config.deleteLogChannel);
  await channel.send({ components: [box], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
}

async function onDelete(client, m) {
  if (!config.deleteLogChannel || !shown(m) || await skipChannel(m.channelId)) return;
  const files = [...(m.attachments?.values() ?? [])].map((a) => `${a.name}: ${a.url}`);
  await send(client, [
    '### Message Deleted',
    `Author: ${m.author} (${m.author.username})`,
    `Channel: <#${m.channelId}>`,
    `Sent: <t:${unix(m.createdTimestamp)}:R>   Deleted: <t:${unix(Date.now())}:R>`,
    quote(clip(m.content?.trim() || '(no text)', 1500)),
    ...(files.length ? [`Attachments:\n${files.join('\n')}`.slice(0, 600)] : []),
  ]);
}

async function onBulk(client, messages, channel) {
  if (!config.deleteLogChannel || channel.guildId !== config.guildId || await skipChannel(channel.id)) return;
  const known = [...messages.values()].filter(shown).sort((a, b) => a.createdTimestamp - b.createdTimestamp);
  const lines = [];
  let used = 0;
  for (const m of known.slice(0, 25)) {
    const line = `${m.author}: ${clip((m.content || '(no text)').replace(/\s+/g, ' '), 150)}`;
    if (used + line.length > 3000) break;
    lines.push(line);
    used += line.length;
  }
  await send(client, [
    '### Messages Deleted',
    `**${messages.size}** messages were deleted in <#${channel.id}>.`,
    lines.length ? `I could read ${lines.length} of them:\n${lines.join('\n')}` : 'I could not read any of them.',
  ]);
}

module.exports = { onDelete, onBulk };
