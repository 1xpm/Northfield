const fs = require('fs');
const path = require('path');
const {
  ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MediaGalleryBuilder,
  MessageFlags, SeparatorBuilder, SeparatorSpacingSize, TextDisplayBuilder,
} = require('discord.js');
const theme = require('./theme');

const ASSETS = path.join(__dirname, '..', 'assets');

// A small helper for building the session panels in one consistent style.
function kit() {
  const files = [];
  const box = new ContainerBuilder().setAccentColor(theme.color());
  const api = {
    box,
    files,
    text(...lines) {
      box.addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')));
      return api;
    },
    line() {
      box.addSeparatorComponents(new SeparatorBuilder());
      return api;
    },
    gap() {
      box.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Large));
      return api;
    },
    // The banner slot. Upload the image to the assets folder and it appears at the top. No file, no banner.
    banner(name) {
      const file = path.join(ASSETS, name);
      if (!fs.existsSync(file)) return api;
      files.push(new AttachmentBuilder(file, { name }));
      box.addMediaGalleryComponents(new MediaGalleryBuilder().addItems((item) => item.setURL(`attachment://${name}`)));
      return api;
    },
    buttons(list) {
      if (list.length) box.addActionRowComponents(new ActionRowBuilder().addComponents(list));
      return api;
    },
    payload(extra = {}) {
      return { components: [box], files, flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] }, ...extra };
    },
  };
  return api;
}

const joinButton = (code) => new ButtonBuilder().setLabel('Join Server').setStyle(ButtonStyle.Link)
  .setURL(`https://policeroleplay.community/join/${encodeURIComponent(code)}`);

const greyButton = (id, label, disabled = false) =>
  new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(ButtonStyle.Secondary).setDisabled(disabled);

const bar = (value, total) => {
  const filled = total ? Math.min(10, Math.round((value / total) * 10)) : 0;
  return '█'.repeat(filled) + '░'.repeat(10 - filled);
};

function duration(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return 'less than a minute';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const part = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return [h && part(h, 'hour'), m && part(m, 'minute')].filter(Boolean).join(' ');
}

const unix = (date) => Math.floor(new Date(date).getTime() / 1000);

module.exports = { kit, joinButton, greyButton, bar, duration, unix };
