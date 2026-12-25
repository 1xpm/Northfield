const config = require('./config');
const { whisper } = require('./ui');

const enabled = () => Boolean(config.partnerGuildId && config.roleSync.length);
const syncedRoles = () => [...new Set(config.roleSync.map((p) => p.main))];

// The main-server roles this person should hold, based on their partner server roles. null means not in the partner server.
function wanted(source) {
  const out = new Set();
  if (source) for (const p of config.roleSync) if (source.roles.cache.has(p.partner)) out.add(p.main);
  return out;
}

async function reconcile(target, source) {
  const want = wanted(source);
  let added = 0;
  let removed = 0;
  for (const id of syncedRoles()) {
    const has = target.roles.cache.has(id);
    if (want.has(id) && !has) {
      await target.roles.add(id, 'Synced from partner server rank');
      added++;
    } else if (!want.has(id) && has) {
      await target.roles.remove(id, 'Synced from partner server rank');
      removed++;
    }
  }
  return { added, removed };
}

// source: the member in the partner server, null if they are not in it, undefined to look them up.
async function syncUser(client, userId, source) {
  if (!enabled()) return;
  const main = client.guilds.cache.get(config.guildId);
  const partner = client.guilds.cache.get(config.partnerGuildId);
  if (!main || !partner) return;
  const from = source === undefined ? await partner.members.fetch({ user: userId, force: true }).catch(() => null) : source;
  const target = await main.members.fetch({ user: userId, force: true }).catch(() => null);
  if (target) await reconcile(target, from);
}

// /syncroles: checks every member of the main server once.
async function syncAll(i) {
  await i.deferReply(whisper());
  if (i.guildId !== config.guildId) return i.editReply('Run this command in the main server.');
  if (!enabled()) return i.editReply('Role sync is not set up. Add PARTNER_GUILD_ID and ROLE_SYNC to the bot variables.');
  const partner = i.client.guilds.cache.get(config.partnerGuildId);
  if (!partner) return i.editReply('I am not in the partner server.');
  const [partnerMembers, mainMembers] = await Promise.all([partner.members.fetch(), i.guild.members.fetch()]);
  let added = 0;
  let removed = 0;
  let failed = 0;
  for (const member of mainMembers.values()) {
    if (member.user.bot) continue;
    try {
      const r = await reconcile(member, partnerMembers.get(member.id) ?? null);
      added += r.added;
      removed += r.removed;
    } catch (e) {
      failed++;
      console.error(`Role sync failed for ${member.id}:`, e.message);
    }
  }
  await i.editReply(`Role sync finished. Roles added: **${added}**. Roles removed: **${removed}**.` +
    (failed ? ` Could not update **${failed}** members. Check that my role is above the synced roles.` : ''));
}

module.exports = { enabled, syncUser, syncAll };
