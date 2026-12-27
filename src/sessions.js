const config = require('./config');
const db = require('./db');
const erlc = require('./erlc');
const ssu = require('./ssu');
const live = require('./session');
const { isStaff, whisper } = require('./ui');
const { kit, joinButton, greyButton, duration, unix } = require('./sessionkit');

const clip = (text, max) => (text && text.length > max ? `${text.slice(0, max - 3)}...` : text);

// The current join code and player count. Either may be missing when the server is offline.
async function serverNow() {
  try {
    const s = await erlc.snapshot();
    return { code: s.JoinKey || null, players: s.CurrentPlayers ?? 0 };
  } catch {
    return { code: null, players: 0 };
  }
}

const mention = () => (config.ssuRole ? `<@&${config.ssuRole}>` : null);
const pingOptions = () => (config.ssuRole ? { allowedMentions: { roles: [config.ssuRole] } } : {});

// "Session Started" announcement. It is edited into the ended state when the session ends.
function startView(s, ended = false) {
  const k = kit();
  k.banner('session-start-banner.png');
  if (!ended && mention()) k.text(mention());
  k.text(`## ${ended ? 'Session Ended' : 'Session Started'}`,
    ended ? `This session at **${config.serverName}** has finished. Thank you to everyone who took part.`
      : `**${config.serverName}** is now live. Join using the button below, or enter the code in ER:LC.`)
    .line()
    .text(
      `**Status**  ${ended ? 'Ended' : 'Live'}`,
      `**Host**  <@${s.host_id}>`,
      ...(s.join_code && !ended ? [`**Join code**  \`${s.join_code}\``] : []),
      `**Started**  <t:${unix(s.started_at)}:R>`,
      ...(s.peacetime ? [`**Peacetime**  ${s.peacetime}`] : []),
    );
  if (s.note) k.line().text(`**Notes**`, s.note);
  if (!ended && s.join_code) k.line().buttons([joinButton(s.join_code)]);
  k.text(`-# ${config.serverName} | Session ${s.id}`);
  return k.payload(!ended ? pingOptions() : {});
}

function endView(s) {
  const k = kit();
  k.banner('session-end-banner.png');
  k.text('## Session Ended', `Thank you to everyone who joined. The session at **${config.serverName}** has now closed.`).line()
    .text(
      `**Duration**  ${duration(new Date(s.ended_at) - new Date(s.started_at))}`,
      `**Peak players**  ${s.peak_players}`,
      `**Host**  <@${s.host_id}>`,
      `**Ended**  <t:${unix(s.ended_at)}:R>`,
    );
  if (s.end_note) k.line().text('**Notes**', s.end_note);
  k.line().text('-# We hope to see you at the next session. Keep an eye out for the next vote.')
    .text(`-# ${config.serverName} | Session ${s.id}`);
  return k.payload();
}

function restartView(s, code, reason) {
  const k = kit();
  k.banner('session-restart-banner.png');
  if (mention()) k.text(mention());
  k.text('## Session Restarting',
    'The server is restarting. Please stay in the Discord and rejoin once it is back online.').line()
    .text(
      `**Host**  <@${s.host_id}>`,
      `**Restart**  Number ${s.restarts}`,
      `**Restarted**  <t:${unix(Date.now())}:R>`,
      ...(reason ? [`**Reason**  ${reason}`] : []),
      ...(code ? [`**Join code**  \`${code}\``] : ['**Join code**  Shared here once the server is back online.']),
    );
  if (code) k.line().buttons([joinButton(code)]);
  k.text(`-# ${config.serverName} | Session ${s.id}`);
  return k.payload(pingOptions());
}

async function activeSession() {
  return (await db.query("SELECT * FROM sessions WHERE status='active' ORDER BY id DESC LIMIT 1"))[0];
}

async function start(i) {
  const active = await activeSession();
  if (active) {
    return i.reply(whisper(`A session is already running (started <t:${unix(active.started_at)}:R>). End it first, or use /session restart.`));
  }
  await i.deferReply(whisper());
  const now = await serverNow();
  const [s] = await db.query(
    `INSERT INTO sessions (host_id, join_code, peacetime, note, peak_players, channel_id)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [i.user.id, now.code, i.options.getString('peacetime'), clip(i.options.getString('note'), 300) ?? null, now.players, i.channelId]);
  try {
    const message = await i.channel.send(startView(s));
    await db.query('UPDATE sessions SET message_id=$2 WHERE id=$1', [s.id, message.id]);
  } catch (e) {
    await db.query('DELETE FROM sessions WHERE id=$1', [s.id]);
    console.error('Could not post the session start:', e.message);
    return i.editReply('I could not post here. Check that I can view and send messages in this channel.');
  }
  await i.editReply(`Session ${s.id} is live.${now.code ? '' : ' The ER:LC server did not report a join code, so the announcement has no join button.'}`);
}

async function end(i) {
  await i.deferReply(whisper());
  const now = await serverNow();
  const [s] = await db.query(
    `UPDATE sessions SET status='ended', ended_at=now(), end_note=$1, peak_players=GREATEST(peak_players,$2)
     WHERE status='active' RETURNING *`,
    [clip(i.options.getString('note'), 300) ?? null, now.players]);
  if (!s) return i.editReply('No session is running. Use /session start first.');
  await i.channel.send(endView(s));
  // The original announcement stops showing a join button.
  try {
    const channel = await i.client.channels.fetch(s.channel_id);
    const message = await channel.messages.fetch(s.message_id);
    await message.edit({ ...startView(s, true), attachments: [] });
  } catch (e) {
    console.error('Could not update the session announcement:', e.message);
  }
  await i.editReply(`Session ${s.id} has ended after ${duration(new Date(s.ended_at) - new Date(s.started_at))}.`);
}

async function restart(i) {
  await i.deferReply(whisper());
  const [s] = await db.query("UPDATE sessions SET restarts = restarts + 1 WHERE status='active' RETURNING *");
  if (!s) return i.editReply('No session is running. Use /session start first.');
  const now = await serverNow();
  await i.channel.send(restartView(s, now.code, clip(i.options.getString('reason'), 300)));
  await i.editReply(`Restart announced (restart ${s.restarts}).`);
}

// /session vote | start | end | restart | panel
async function command(i) {
  if (!isStaff(i)) return i.reply(whisper('Only staff can run sessions.'));
  const sub = i.options.getSubcommand();
  if (sub === 'vote') return ssu.start(i);
  if (sub === 'panel') return live.panel(i);
  if (sub === 'start') return start(i);
  if (sub === 'end') return end(i);
  return restart(i);
}

module.exports = { command };
