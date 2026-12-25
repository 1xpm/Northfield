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

// The reaction for a correct count. Chosen with /counting emoji, otherwise COUNTING_EMOJI, otherwise a check mark.
const DEFAULT_EMOJI = '✅';
let chosen; // undefined until loaded, null when none was chosen
let warned = false;

async function loadEmoji() {
  const [row] = await db.query("SELECT value FROM settings WHERE key='counting_emoji'");
  chosen = row?.value ?? null;
}

async function currentEmoji() {
  if (chosen === undefined) await loadEmoji();
  return chosen ?? config.countingEmoji ?? DEFAULT_EMOJI;
}

const react = (m, emoji) => m.react(emoji).catch((e) => {
  if (warned) return;
  warned = true;
  console.error('Could not react to a count. Check Add Reactions and the emoji:', e.message);
});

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
    await Promise.all([
      react(m, await currentEmoji()),
      post(m.channel, state, statusMessage('Correct',
        [`${m.author} counted **${number}**.`, `Next number: **${number + 1}**`], high)),
    ]);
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
    await loadEmoji();
    const state = await getState();
    if (state.status_id) return;
    const channel = await client.channels.fetch(config.countingChannel);
    await post(channel, state, statusMessage('Counting',
      [`The count is at **${state.current}**.`, `Next number: **${state.current + 1}**`], state.high));
  } catch (e) {
    console.error('Counting could not start. Check COUNTING_CHANNEL_ID and my permissions there:', e.message);
  }
}

// /counting emoji: pick the reaction. The emoji is tested on the status message before it is saved.
async function setEmoji(i) {
  await i.deferReply(whisper());
  const input = i.options.getString('emoji', true).trim();
  if (input.toLowerCase() === 'default') {
    await db.query("DELETE FROM settings WHERE key='counting_emoji'");
    chosen = null;
    return i.editReply(`The reaction is back to ${await currentEmoji()}.`);
  }
  try {
    const channel = await i.client.channels.fetch(config.countingChannel);
    const { status_id: statusId } = await getState();
    if (statusId) {
      const reaction = await (await channel.messages.fetch(statusId)).react(input);
      await reaction.users.remove(i.client.user.id).catch(() => {});
    }
  } catch (e) {
    return i.editReply('Discord would not accept that emoji. Use a normal emoji or one from this server, and check that I have Add Reactions.');
  }
  await db.query("INSERT INTO settings (key, value) VALUES ('counting_emoji', $1) ON CONFLICT (key) DO UPDATE SET value=$1", [input]);
  chosen = input;
  await i.editReply(`I will now react with ${input} to every correct count.`);
}

// /counting stats, /counting reset and /counting emoji
async function command(i) {
  if (!enabled()) return i.reply(whisper('Counting is not set up. Add COUNTING_CHANNEL_ID to the bot variables.'));
  const sub = i.options.getSubcommand();
  if (sub === 'stats') {
    const state = await getState();
    return i.reply(whisper(`Current count: **${state.current}**. Next number: **${state.current + 1}**. Highest count: **${state.high}**.`));
  }
  if (!isStaff(i)) return i.reply(whisper('Only staff can change the counting game.'));
  if (sub === 'emoji') return setEmoji(i);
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
