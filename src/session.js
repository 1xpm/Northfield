const { SectionBuilder, TextDisplayBuilder } = require('discord.js');
const config = require('./config');
const { kit, joinButton, greyButton } = require('./sessionkit');
const db = require('./db');
const erlc = require('./erlc');
const { whisper } = require('./ui');
const theme = require('./theme');
const panelstore = require('./panelstore');

async function getState() {
  try {
    const s = await erlc.snapshot();
    return {
      status: s.CurrentPlayers > 0 ? 'online' : 'offline',
      players: `${s.CurrentPlayers}/${s.MaxPlayers}`,
      queue: String(s.Queue?.length ?? 0),
      staff: String((s.Players ?? []).filter((p) => p.Permission && p.Permission !== 'Normal').length),
      code: s.JoinKey || null,
    };
  } catch (e) {
    // The API answers 422 when the server has no players.
    if (e.status === 422) return { status: 'offline', players: '0', queue: '0', staff: '0', code: null };
    console.error('Session status failed:', e.message);
    return { status: 'unavailable', players: '-', queue: '-', staff: '-', code: null };
  }
}

function build(state) {
  const k = kit();
  const grey = (id, label) => greyButton(`session:${id}`, label, true);
  const counter = (id, title, about, value) => k.box.addSectionComponents(
    new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${title}**\n-# ${about}`))
      .setButtonAccessory(grey(id, value)));
  const status = { online: 'Online', offline: 'Offline', unavailable: 'Unavailable' }[state.status];

  k.banner('session-banner.png');
  k.text('## Session Status',
    'Live information from the server. Sessions are hosted at the discretion of our senior team, so please watch this channel for votes and start-ups, and do not ask for a session directly.')
    .line();
  counter('players', 'Players In-Game', 'Everyone currently playing in the server.', state.players);
  counter('queue', 'Queue', 'Players waiting for a space to open up.', state.queue);
  counter('staff', 'Staff On Duty', 'Staff members in-game and ready to help.', state.staff);
  k.line().text(`**Status**  ${status}`, ...(state.code ? [`**Join code**  \`${state.code}\``] : []))
    .buttons(state.code ? [joinButton(state.code)] : [])
    .text(`-# ${config.serverName} | Updates automatically every minute.`);
  return k.payload();
}

let shown = null;

async function panel(i) {
  await i.deferReply(whisper());
  const state = await getState();
  await panelstore.remember('session', await i.channel.send(build(state)));
  shown = JSON.stringify(state);
  await i.deleteReply();
}

// Rebuilds the posted panel right now, for example after the embed colour changes.
async function refresh(client) {
  const state = await getState();
  const ok = await panelstore.edit(client, 'session', build(state));
  if (ok) shown = JSON.stringify(state);
  return ok;
}

function start(client) {
  let failures = 0;
  const update = async () => {
    try {
      if (await panelstore.load('session')) {
        const state = await getState();
        failures = state.status === 'unavailable' ? failures + 1 : 0;
        const next = JSON.stringify(state);
        // Ignore brief API errors, and only edit when something changed.
        if (next !== shown && (failures === 0 || failures >= 3)) {
          if (await panelstore.edit(client, 'session', build(state))) shown = next;
        }
      }
    } catch (e) {
      console.error('Session panel update failed:', e.message);
    }
    setTimeout(update, 60_000);
  };
  update();
}

module.exports = { panel, refresh, start };
