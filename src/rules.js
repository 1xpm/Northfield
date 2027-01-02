const fs = require('fs');
const path = require('path');
const {
  ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, EmbedBuilder,
  MediaGalleryBuilder, MessageFlags, SeparatorBuilder, TextDisplayBuilder,
} = require('discord.js');
const config = require('./config');
const { whisper } = require('./ui');
const theme = require('./theme');
const panelstore = require('./panelstore');
const data = require('./rulesdata');

const BANNER = path.join(__dirname, '..', 'assets', 'rules-banner.png');
const MAX_EMBEDS = 10;
const MAX_CHARS = 5500; // Discord allows 6000 characters of embeds per message

const mention = (id, fallback) => (id ? `<#${id}>` : fallback);

// The introduction: banner, welcome text, useful channels and the Roblox group button.
function build(postedAt) {
  const box = new ContainerBuilder().setAccentColor(theme.color());
  const text = (content) => new TextDisplayBuilder().setContent(content);
  const line = () => box.addSeparatorComponents(new SeparatorBuilder());
  const files = [];
  if (fs.existsSync(BANNER)) {
    files.push(new AttachmentBuilder(BANNER, { name: 'rules-banner.png' }));
    box.addMediaGalleryComponents(new MediaGalleryBuilder().addItems((item) => item.setURL('attachment://rules-banner.png')));
    line();
  }
  box.addTextDisplayComponents(text(`## Community Standards | ${config.serverName}\n` +
    'Welcome. Every member is expected to follow these standards. They are enforced by our staff team, ' +
    `who may take action at their discretion. Last updated <t:${Math.floor(new Date(postedAt).getTime() / 1000)}:R>.`));
  line();
  box.addTextDisplayComponents(
    text('> The Discord rules and the in-game rules are below. For information about roles, joining the team ' +
      `and common questions, visit ${mention(config.aboutChannel, 'our information channel')}.`),
    text(`> Need help? Our team can support you in ${mention(config.supportChannel, 'our support channel')}. ` +
      `Server information is in ${mention(config.sessionChannel, 'our sessions channel')}.`),
  );
  line();
  box.addTextDisplayComponents(text([
    '### About Our Community',
    `${config.serverName} is an ER:LC community focused on realistic and professional roleplay, with police, ` +
      'emergency service and civilian roles, hosted sessions and a dedicated staff team.',
    '',
    '### Before You Take Part',
    '- Read both the Discord rules and the game rules.',
    '- Complete verification to unlock the server.',
    '- Wait for a session to be announced before joining.',
    '- Not knowing a rule is not a defence for breaking it.',
  ].join('\n')));
  if (config.robloxGroup?.startsWith('https://')) {
    line();
    box.addActionRowComponents(new ActionRowBuilder().addComponents(
      new ButtonBuilder().setLabel('Our Roblox Group').setStyle(ButtonStyle.Link).setURL(config.robloxGroup)));
  }
  return { components: [box], files, flags: MessageFlags.IsComponentsV2 };
}

// One card per section, with the rules lettered automatically (Section 1A, 1B ...).
function cards(sections, postedAt) {
  const embeds = sections.map((section, n) => new EmbedBuilder()
    .setColor(data.COLORS[n % data.COLORS.length])
    .setDescription([
      `### ***Section ${n + 1}: ${section.title}***`,
      ...section.rules.map((rule, i) => `**Section ${n + 1}${String.fromCharCode(65 + i)}**: ${rule}`),
    ].join('\n')));
  embeds.at(-1).setFooter({ text: `${config.serverName} | Rules last updated` }).setTimestamp(new Date(postedAt));
  return embeds;
}

// Discord limits a message to 10 embeds and 6000 characters, so long rule sets are split over several messages.
function chunk(embeds) {
  const groups = [];
  let current = [];
  let size = 0;
  for (const embed of embeds) {
    const length = (embed.data.description?.length ?? 0) + (embed.data.footer?.text.length ?? 0);
    if (current.length && (current.length >= MAX_EMBEDS || size + length > MAX_CHARS)) {
      groups.push(current);
      current = [];
      size = 0;
    }
    current.push(embed);
    size += length;
  }
  if (current.length) groups.push(current);
  return groups;
}

async function postGroup(channel, key, heading, sections, postedAt) {
  const groups = chunk(cards(sections, postedAt));
  for (const [n, embeds] of groups.entries()) {
    const message = await channel.send({
      content: n === 0 ? `## ${heading}` : undefined, embeds, allowedMentions: { parse: [] },
    });
    await panelstore.remember(`rules_${key}_${n}`, message);
  }
}

// /rulespanel: replaces the old rules messages with the introduction, the Discord rules and the game rules.
async function panel(i) {
  await i.deferReply(whisper());
  await panelstore.discard(i.client, 'rules');
  const postedAt = new Date();
  await panelstore.remember('rules', await i.channel.send(build(postedAt)));
  await postGroup(i.channel, 'discord', 'Discord Rules', data.discord, postedAt);
  await postGroup(i.channel, 'game', 'Game Rules', data.game, postedAt);
  await i.deleteReply();
}

// Only the introduction follows the embed colour. The rule cards keep their own stripe colours.
async function refresh(client) {
  const saved = await panelstore.load('rules');
  return saved ? panelstore.edit(client, 'rules', build(saved.posted_at)) : false;
}

module.exports = { panel, refresh, cards, chunk };
