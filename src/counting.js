const { ContainerBuilder, MessageFlags, TextDisplayBuilder } = require('discord.js');
const config = require('./config');
const db = require('./db');
const theme = require('./theme');
const { isStaff, whisper } = require('./ui');

// Messages are handled one at a time, in the order they arrive.
let queue = Promise.resolve();
const enqueue = (job) => {
  queue = queue.then(job).catch((e) => console.error('Counting failed:', e.message));
  return queue;
};

const enabled = () => Boolean(config.countingChannel);

async function getState() {
  await db.query('INSERT INTO counting (channel_id) VALUES ($1) ON CONFLICT DO NOTHING', [config.countingChannel]);
  return (await db.query('SELECT * FROM counting WHERE channel_id=$1', [config.countingChannel]))[0];
}

function statusMessage(title, lines, high) {
  const box = new ContainerBuilder().setAccentColor(theme.color());
  box.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    [`### ${title}`, ...lines, `-# Highest count: ${high}`].join('\n')));
  return { components: [box], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
}

// Posts the new status first, then deletes the previous one, so the bot's latest message is always at the bottom.
async function post(channel, state, payload) {
  const sent = await channel.send(payload);
  await db.query('UPDATE counting SET status_id=$2 WHERE channel_id=$1', [config.countingChannel, sent.id]);
  if (state.status_id) await channel.messages.delete(state.status_id).catch(() => {});
}

async function handle(m) {
  const state = await getState();
  const text = m.content.trim();
  // Only numbers belong in this channel. Anything else is removed and does not count as a mistake.
  if (!/^\d{1,9}$/.test(text)) {
    await m.delete().catch(() => {});
    return;
  }
  const number = Number(text);
  const expected = state.current + 1;
  const twice = number === expected && state.last_user === m.author.id;

  if (number === expected && !twice) {
    const high = Math.max(state.high, number);
    await db.query('UPDATE counting SET current=$2, last_user=$3, high=$4 WHERE channel_id=$1',
      [config.countingChannel, number, m.author.id, high]);
    await post(m.channel, state, statusMessage('Correct',
      [`${m.author} counted **${number}**.`, `Next number: **${number + 1}**`], high));
    return;
  }
  await db.query('UPDATE counting SET current=0, last_user=NULL WHERE channel_id=$1', [config.countingChannel]);
  await post(m.channel, state, statusMessage('Wrong', [
    twice ? `${m.author} counted twice in a row.` : `${m.author} said **${number}**, but the next number was **${expected}**.`,
    'The count has been reset to 0. Start again from **1**.',
  ], state.high));
}

function onMessage(m) {
  if (!enabled() || m.channelId !== config.countingChannel || m.guildId !== config.guildId || m.author.bot) return;
  enqueue(() => handle(m));
}

// Makes sure the channel has its status message when the bot starts.
async function start(client) {
  if (!enabled()) return;
  try {
    const state = await getState();
    if (state.status_id) return;
    const channel = await client.channels.fetch(config.countingChannel);
    await post(channel, state, statusMessage('Counting',
      [`The count is at **${state.current}**.`, `Next number: **${state.current + 1}**`], state.high));
  } catch (e) {
    console.error('Counting could not start. Check COUNTING_CHANNEL_ID and my permissions there:', e.message);
  }
}

// /counting stats and /counting reset
async function command(i) {
  if (!enabled()) return i.reply(whisper('Counting is not set up. Add COUNTING_CHANNEL_ID to the bot variables.'));
  const sub = i.options.getSubcommand();
  if (sub === 'stats') {
    const state = await getState();
    return i.reply(whisper(`Current count: **${state.current}**. Next number: **${state.current + 1}**. Highest count: **${state.high}**.`));
  }
  if (!isStaff(i)) return i.reply(whisper('Only staff can reset the count.'));
  await i.deferReply(whisper());
  await enqueue(async () => {
    const state = await getState();
    await db.query('UPDATE counting SET current=0, last_user=NULL WHERE channel_id=$1', [config.countingChannel]);
    const channel = await i.client.channels.fetch(config.countingChannel);
    await post(channel, state, statusMessage('Counting reset',
      ['Staff reset the count to 0.', 'Start again from **1**.'], state.high));
  });
  await i.editReply('The count was reset.');
}

module.exports = { onMessage, start, command };
