const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MediaGalleryBuilder,
  MessageFlags, ModalBuilder, SeparatorBuilder, TextDisplayBuilder, TextInputBuilder, TextInputStyle,
} = require('discord.js');
const config = require('./config');
const { whisper } = require('./ui');
const theme = require('./theme');
const panelstore = require('./panelstore');
const db = require('./db');
const roblox = require('./roblox');

const ASSETS = path.join(__dirname, '..', 'assets');

function build() {
  const files = [];
  const box = new ContainerBuilder().setAccentColor(theme.color());
  const addImage = (name) => {
    const file = path.join(ASSETS, name);
    if (!fs.existsSync(file)) return;
    files.push(new AttachmentBuilder(file, { name }));
    box.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems((item) => item.setURL(`attachment://${name}`)));
  };

  addImage('verify-banner.png');
  box.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    `Verification in **${config.serverName}** is *essential* to gain **full access** to the server and its features.`,
    '',
    '**Why verify?**',
    '- **Keep the community safe** from bots, spam and raid accounts.',
    '- **Unlock the server**, including channels, sessions and events.',
    '- **Join the roleplay** and hear about server start-ups.',
    '- **Get support** and apply to join our team.',
    '',
    '**Getting started**',
    '- Click the **Verify** button below.',
    ...(roblox.oauthEnabled()
      ? ['- Type the *4-digit code* in the pop-up.', '- Press **Sign In With Roblox** and approve.']
      : ['- Type the *4-digit code* and your **Roblox username** in the pop-up.',
        '- Add the phrase I give you to your Roblox profile description, then press **Confirm**.']),
    '- Your nickname is set to your Roblox username.',
    '',
    '> By verifying, you agree to follow our **server rules** and Discord’s Terms of Service.',
  ].join('\n')));
  addImage('verify-footer.png');
  box.addSeparatorComponents(new SeparatorBuilder());
  box.addActionRowComponents(new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('verify:start').setLabel('Verify').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('verify:brand').setLabel(config.serverName)
      .setStyle(ButtonStyle.Secondary).setDisabled(true),
  ));

  return { components: [box], files, flags: MessageFlags.IsComponentsV2 };
}

async function panel(i) {
  await i.deferReply(whisper());
  await panelstore.remember('verify', await i.channel.send(build()));
  await i.deleteReply();
}

const refresh = (client) => panelstore.edit(client, 'verify', build());

const getRole = (i) => (config.verifiedRole ? i.guild.roles.cache.get(config.verifiedRole) : null);

async function start(i) {
  const role = getRole(i);
  if (!role) return i.reply(whisper('Verification is not set up yet. Please tell a staff member.'));
  if (i.member.roles.cache.has(role.id)) return i.reply(whisper('You are already verified.'));
  const code = String(Math.floor(1000 + Math.random() * 9000));
  const rows = [new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('code')
    .setLabel(`Type this code: ${code}`).setStyle(TextInputStyle.Short).setMinLength(4).setMaxLength(4).setRequired(true))];
  if (!roblox.oauthEnabled()) {
    rows.push(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('roblox')
      .setLabel('Your Roblox username').setStyle(TextInputStyle.Short).setMinLength(3).setMaxLength(20).setRequired(true)));
  }
  return i.showModal(new ModalBuilder().setCustomId(`verify:submit:${code}`).setTitle('Verification').addComponents(rows));
}

// Step 1: the code is checked, then the member is sent to Roblox (or asked for their username).
async function submit(i, code) {
  await i.deferReply(whisper());
  if (i.fields.getTextInputValue('code').trim() !== code) {
    return i.editReply('That code did not match. Press **Verify** to try again.');
  }
  if (roblox.oauthEnabled()) return startSignIn(i);
  return beginPhrase(i, i.fields.getTextInputValue('roblox').trim());
}

// Sign in with Roblox: one click to Roblox, approve, and the bot finishes the rest.
async function startSignIn(i) {
  const state = crypto.randomBytes(24).toString('base64url');
  const { verifier, challenge } = roblox.pkcePair();
  await db.query('DELETE FROM roblox_oauth WHERE discord_id=$1', [i.user.id]);
  await db.query("INSERT INTO roblox_oauth (state, discord_id, verifier, expires_at) VALUES ($1,$2,$3, now() + interval '15 minutes')",
    [state, i.user.id, verifier]);
  return i.editReply({
    content: 'Code accepted. Press **Sign In With Roblox**, approve the request, and you will be verified automatically. Your nickname will become your Roblox username. The link works for 15 minutes.',
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setLabel('Sign In With Roblox').setStyle(ButtonStyle.Link).setURL(roblox.authorizeUrl(state, challenge)),
      new ButtonBuilder().setCustomId('verify:manual').setLabel('Use My Profile Instead').setStyle(ButtonStyle.Secondary))],
  });
}

// Backup method: only available right after the code was accepted.
async function manual(i) {
  const [started] = await db.query('SELECT 1 FROM roblox_oauth WHERE discord_id=$1 AND expires_at > now()', [i.user.id]);
  if (!started) return i.reply(whisper('Press **Verify** on the panel and enter the code first.'));
  return i.showModal(new ModalBuilder().setCustomId('verify:manualname').setTitle('Verify with your profile').addComponents(
    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('roblox').setLabel('Your Roblox username')
      .setStyle(TextInputStyle.Short).setMinLength(3).setMaxLength(20).setRequired(true))));
}

async function manualSubmit(i) {
  await i.deferReply(whisper());
  const [started] = await db.query('SELECT 1 FROM roblox_oauth WHERE discord_id=$1 AND expires_at > now()', [i.user.id]);
  if (!started) return i.editReply('Press **Verify** on the panel and enter the code first.');
  return beginPhrase(i, i.fields.getTextInputValue('roblox').trim());
}

// Profile method, step 1: find the Roblox account and issue a phrase to put on the profile.
async function beginPhrase(i, name) {
  if (!roblox.validName(name)) {
    return i.editReply('That does not look like a Roblox username. Use 3 to 20 letters, numbers or underscores, with no spaces.');
  }
  let account;
  try {
    account = await roblox.findByUsername(name);
  } catch (e) {
    console.error('Roblox lookup failed:', e.message);
    return i.editReply('I could not reach Roblox just now. Please try again in a minute.');
  }
  if (!account) return i.editReply(`I could not find a Roblox user named **${name}**. Check the spelling and try again.`);
  const [taken] = await db.query('SELECT 1 FROM roblox_links WHERE roblox_id=$1 AND discord_id<>$2', [String(account.id), i.user.id]);
  if (taken) return i.editReply('That Roblox account is already linked to a different Discord account. Contact staff if this is a mistake.');

  const phrase = `verify-${crypto.randomBytes(5).toString('hex')}`;
  await db.query(
    `INSERT INTO roblox_pending (discord_id, roblox_id, roblox_name, phrase, expires_at)
     VALUES ($1,$2,$3,$4, now() + interval '15 minutes')
     ON CONFLICT (discord_id) DO UPDATE SET roblox_id=$2, roblox_name=$3, phrase=$4, expires_at=now() + interval '15 minutes'`,
    [i.user.id, String(account.id), account.name, phrase]);
  return i.editReply({
    content: [
      `I found the Roblox account **${account.name}**. To prove it is yours, add this phrase anywhere in your Roblox profile description (the About section):`,
      `\`${phrase}\``,
      'Save your profile, then press **Confirm**. The phrase expires in 15 minutes.',
    ].join('\n'),
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('verify:confirm').setLabel('Confirm').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setLabel('Open Roblox Profile').setStyle(ButtonStyle.Link).setURL(roblox.profileUrl(account.id)))],
  });
}

// Profile method, step 2: the phrase is looked for on the profile.
async function confirm(i) {
  await i.deferReply(whisper());
  const [pending] = await db.query('SELECT * FROM roblox_pending WHERE discord_id=$1 AND expires_at > now()', [i.user.id]);
  if (!pending) return i.editReply('Your verification has expired or was never started. Press **Verify** on the panel to start again.');
  let profile;
  try {
    profile = await roblox.getProfile(pending.roblox_id);
  } catch (e) {
    console.error('Roblox profile check failed:', e.message);
    return i.editReply('I could not reach Roblox just now. Please press **Confirm** again in a minute.');
  }
  if (!profile || !profile.description.includes(pending.phrase)) {
    return i.editReply(`I could not find \`${pending.phrase}\` in the description of **${pending.roblox_name}** yet. Make sure you saved your profile, wait a few seconds, then press **Confirm** again.`);
  }
  const result = await complete(i.client, i.user.id, { id: profile.id, name: profile.name });
  await i.editReply(result.message);
}

// Gives the verified role, links the Roblox account and sets the nickname. Used by both methods.
async function complete(client, discordId, account) {
  const guild = client.guilds.cache.get(config.guildId);
  const member = await guild?.members.fetch(discordId).catch(() => null);
  if (!member) return { ok: false, message: 'I could not find you in the server. Join it and press **Verify** again.' };
  const [taken] = await db.query('SELECT 1 FROM roblox_links WHERE roblox_id=$1 AND discord_id<>$2', [String(account.id), discordId]);
  if (taken) return { ok: false, message: 'That Roblox account is already linked to a different Discord account. Contact staff if this is a mistake.' };
  try {
    await member.roles.add(guild.roles.cache.get(config.verifiedRole));
    if (config.unverifiedRole) await member.roles.remove(config.unverifiedRole);
  } catch (e) {
    console.error('Verification failed:', e.message);
    return { ok: false, message: 'I could not give you the role. Staff: give me Manage Roles and move my role above the verified role.' };
  }
  await db.query(
    `INSERT INTO roblox_links (discord_id, roblox_id, roblox_name) VALUES ($1,$2,$3)
     ON CONFLICT (discord_id) DO UPDATE SET roblox_id=$2, roblox_name=$3, linked_at=now()`,
    [discordId, String(account.id), account.name]);
  await db.query('DELETE FROM roblox_pending WHERE discord_id=$1', [discordId]);
  await db.query('DELETE FROM roblox_oauth WHERE discord_id=$1', [discordId]);
  let renamed = true;
  try {
    await member.setNickname(account.name, 'Roblox verification');
  } catch (e) {
    renamed = false;
    console.error('Could not set the nickname:', e.message);
  }
  return {
    ok: true, name: account.name, renamed,
    message: `You are verified as **${account.name}**. Welcome to **${config.serverName}**!` +
      (renamed ? '' : ' I could not change your nickname, so please set it to your Roblox username yourself.'),
  };
}

module.exports = { panel, refresh, start, submit, manual, manualSubmit, confirm, complete };
