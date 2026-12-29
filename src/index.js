const { Client, Events, GatewayIntentBits, Options, Partials } = require('discord.js');
const config = require('./config');
const db = require('./db');
const commands = require('./commands');
const ssu = require('./ssu');
const tickets = require('./tickets');
const verification = require('./verification');
const session = require('./session');
const stats = require('./stats');
const welcome = require('./welcome');
const rules = require('./rules');
const rolesync = require('./rolesync');
const boosters = require('./boosters');
const counting = require('./counting');
const deletelog = require('./deletelog');
const theme = require('./theme');
const { createGiveawaySystem } = require('./giveaways');
const startWeb = require('./web');
const { startPolling } = require('./logs');
const { whisper } = require('./ui');

// The members intent is privileged, so only request it when a feature that needs it is switched on.
const intents = [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages];
if (config.welcomeChannel || config.partnerGuildId || config.unverifiedRole || config.boosterRole) intents.push(GatewayIntentBits.GuildMembers);
// Counting and the deleted message log read message text, which is also a privileged intent.
if (config.countingChannel || config.deleteLogChannel) intents.push(GatewayIntentBits.MessageContent);
const clientOptions = { intents };
if (config.deleteLogChannel) {
  // Keep recent messages for 24 hours (up to 500 per channel) so deleted ones can still be shown.
  clientOptions.partials = [Partials.Message, Partials.Channel];
  clientOptions.makeCache = Options.cacheWithLimits({ ...Options.DefaultMakeCacheSettings, MessageManager: 500 });
  clientOptions.sweepers = { ...Options.DefaultSweeperSettings, messages: { interval: 3600, lifetime: 86400 } };
}
const client = new Client(clientOptions);
const giveaways = createGiveawaySystem({ client, pool: db.pool, color: theme.color, staffRoleId: config.staffRole });
client.giveaways = giveaways;
const logError = (label) => (e) => console.error(`${label}:`, e.message);
client.on(Events.GuildMemberAdd, (member) => {
  // New members are held in Unverified until they pass verification.
  if (config.unverifiedRole && member.guild.id === config.guildId && !member.user.bot) {
    member.roles.add(config.unverifiedRole, 'New member, awaiting verification').catch(logError('Could not give the Unverified role'));
  }
  if (config.welcomeChannel) welcome(member).catch(logError('Welcome failed'));
  // Someone who already holds a partner server rank gets their main server role when they join.
  if (member.guild.id === config.guildId) rolesync.syncUser(client, member.id).catch(logError('Role sync failed'));
});
// partner server rank changes: roles added or removed there are mirrored in the main server.
client.on(Events.GuildMemberUpdate, (_, member) => {
  if (member.guild.id === config.partnerGuildId) rolesync.syncUser(client, member.id, member).catch(logError('Role sync failed'));
  if (member.guild.id === config.guildId) boosters.syncMember(member).catch(logError('Booster role failed'));
});
client.on(Events.GuildMemberRemove, (member) => {
  if (member.guild.id === config.partnerGuildId) rolesync.syncUser(client, member.id, null).catch(logError('Role sync failed'));
});

client.once(Events.ClientReady, async () => {
  console.log(`Logged in as ${client.user.tag}`);
  try {
    await client.application.commands.set([...commands.definitions, ...giveaways.commands], config.guildId);
    console.log('Slash commands registered');
  } catch (e) {
    console.error('Command registration failed. Check GUILD_ID and the bot invite:', e.message);
  }
  if (config.partnerGuildId) {
    try {
      await client.application.commands.set(commands.definitions.filter((c) => ['promote', 'demote', 'strike'].includes(c.name)), config.partnerGuildId);
      console.log('Partner server slash commands registered');
    } catch (e) {
      console.error('Partner server command registration failed. Is the bot in the partner server?', e.message);
    }
  }
  startPolling(client);
  giveaways.start().catch((e) => console.error('Giveaways could not start:', e.message));
  session.start(client);
  stats.start(client);
  tickets.start(client);
  counting.start(client);
});

client.on(Events.InteractionCreate, async (i) => {
  try {
    const inPartner = config.partnerGuildId && i.guildId === config.partnerGuildId;
    if (i.guildId !== config.guildId && !(inPartner && i.isChatInputCommand() && ['promote', 'demote', 'strike'].includes(i.commandName))) return;
    if (await giveaways.handle(i)) return;
    if (i.isChatInputCommand()) return await commands.run(i);
    if (i.isModalSubmit() && i.customId.startsWith('ticket:submit')) {
      return await tickets.create(i, i.customId.split(':')[2]);
    }
    if (i.isModalSubmit() && i.customId === 'verify:manualname') return await verification.manualSubmit(i);
    if (i.isModalSubmit() && i.customId.startsWith('verify:submit')) {
      return await verification.submit(i, i.customId.split(':')[2]);
    }
    if (!i.isButton()) return;
    if (i.customId.startsWith('rules:')) return await rules.show(i, i.customId.split(':')[1]);
    if (i.customId === 'verify:start') return await verification.start(i);
    if (i.customId === 'verify:confirm') return await verification.confirm(i);
    if (i.customId === 'verify:manual') return await verification.manual(i);
    const [area, action, id] = i.customId.split(':');
    if (area === 'ssu') await ssu.button(i, action, Number(id));
    else if (action === 'open') await tickets.showForm(i, id);
    else if (action === 'close') await tickets.close(i);
    else if (action === 'claim' || action === 'unclaim') await tickets.claim(i, action === 'unclaim');
  } catch (e) {
    console.error('Interaction failed:', e);
    const msg = `Something went wrong: ${e.message}`.slice(0, 500);
    const send = i.deferred || i.replied ? i.followUp(whisper(msg)) : i.reply(whisper(msg));
    await send.catch(() => {});
  }
});

client.on(Events.MessageCreate, (m) => {
  counting.onMessage(m);
  if (m.guildId === config.guildId) tickets.onMessage(m).catch((e) => console.error(e.message));
});
client.on(Events.MessageDelete, (m) => deletelog.onDelete(client, m).catch(logError('Delete log failed')));
client.on(Events.MessageBulkDelete, (messages, channel) => deletelog.onBulk(client, messages, channel).catch(logError('Delete log failed')));
client.on(Events.ChannelDelete, (c) => tickets.markClosed(c.id).catch((e) => console.error(e.message)));
client.on(Events.Error, (e) => console.error('Discord error:', e.message));

(async () => {
  await db.init();
  await theme.load();
  startWeb(client);
  await client.login(config.token);
})().catch((e) => {
  console.error('Startup failed:', e.message);
  process.exit(1);
});

process.on('SIGTERM', async () => {
  await client.destroy();
  await db.pool.end();
  process.exit(0);
});
