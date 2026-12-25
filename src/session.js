const fs = require('fs');
const path = require('path');
const {
  ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MediaGalleryBuilder,
  MessageFlags, SectionBuilder, SeparatorBuilder, TextDisplayBuilder,
} = require('discord.js');
const db = require('./db');
const erlc = require('./erlc');
const { whisper } = require('./ui');
const theme = require('./theme');
const panelstore = require('./panelstore');

const BANNER = path.join(__dirname, '..', 'assets', 'session-banner.png');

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
  const box = new ContainerBuilder().setAccentColor(theme.color());
  const text = (content) => new TextDisplayBuilder().setContent(content);
  const line = () => box.addSeparatorComponents(new SeparatorBuilder());
  const grey = (id, label) =>
    new ButtonBuilder().setCustomId(`session:${id}`).setLabel(label).setStyle(ButtonStyle.Secondary).setDisabled(true);
  const counter = (id, title, about, value) => box.addSectionComponents(
    new SectionBuilder().addTextDisplayComponents(text(`**${title}**\n-# ${about}`)).setButtonAccessory(grey(id, value)));

  box.addTextDisplayComponents(text('## Sessions\n> Sessions are hosted at the discretion of our senior team. ' +
    'Watch this channel for votes and start-ups, and please do not ask for a session directly.'));
  line();
  counter('players', 'Players In-Game', 'Everyone currently playing in the server.', state.players);
  counter('queue', 'Queue', 'Players waiting for a space to open up.', state.queue);
  counter('staff', 'Staff On Duty', 'Staff members in-game and ready to help.', state.staff);
  line();

  const labels = { online: 'Server Online', offline: 'Server Offline', unavailable: 'Status Unavailable' };
  const buttons = [grey('status', labels[state.status])];
  if (state.code) {
    buttons.push(new ButtonBuilder().setLabel('Join Server').setStyle(ButtonStyle.Link)
      .setURL(`https://policeroleplay.community/join/${encodeURIComponent(state.code)}`));
  }
  box.addActionRowComponents(new ActionRowBuilder().addComponents(buttons));

  const files = [];
  if (fs.existsSync(BANNER)) {
    line();
    files.push(new AttachmentBuilder(BANNER, { name: 'session-banner.png' }));
    box.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems((item) => item.setURL('attachment://session-banner.png')));
  }
  return { components: [box], files, flags: MessageFlags.IsComponentsV2 };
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
