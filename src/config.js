const required = ['DISCORD_TOKEN', 'GUILD_ID', 'ERLC_SERVER_KEY', 'DATABASE_URL', 'DASHBOARD_PASSWORD'];
const missing = required.filter((k) => !process.env[k]?.trim());
if (missing.length) {
  console.error(`Missing environment variables: ${missing.join(', ')}`);
  process.exit(1);
}
const env = (k) => process.env[k]?.trim() || null;

// ROLE_SYNC=partnerRoleId:mainRoleId,partnerRoleId:mainRoleId
const roleSync = (env('ROLE_SYNC') || '').split(',').map((s) => s.trim()).filter(Boolean).map((pair) => {
  const [partner, main] = pair.split(':').map((x) => x.trim());
  if (!/^\d{17,20}$/.test(partner || '') || !/^\d{17,20}$/.test(main || '')) {
    console.warn(`Ignoring invalid ROLE_SYNC entry: ${pair}`);
    return null;
  }
  return { partner, main };
}).filter(Boolean);

module.exports = {
  token: env('DISCORD_TOKEN'),
  guildId: env('GUILD_ID'),
  erlcKey: env('ERLC_SERVER_KEY'),
  databaseUrl: env('DATABASE_URL'),
  password: env('DASHBOARD_PASSWORD'),
  staffRole: env('STAFF_ROLE_ID'),
  ticketCategory: env('TICKET_CATEGORY_ID'),
  joinChannel: env('JOIN_LOG_CHANNEL_ID'),
  killChannel: env('KILL_LOG_CHANNEL_ID'),
  serverName: env('SERVER_NAME') || 'Northfield City Roleplay',
  ticketCategories: {
    general: env('TICKET_CATEGORY_GENERAL_ID') || env('TICKET_CATEGORY_ID'),
    staff: env('TICKET_CATEGORY_STAFF_ID') || env('TICKET_CATEGORY_ID'),
    player: env('TICKET_CATEGORY_PLAYER_ID') || env('TICKET_CATEGORY_ID'),
    application: env('TICKET_CATEGORY_APPLICATION_ID') || env('TICKET_CATEGORY_ID'),
  },
  ticketRoles: {
    general: env('TICKET_ROLE_GENERAL_ID') || env('STAFF_ROLE_ID'),
    // No fallback: ordinary staff must not read reports about staff.
    staff: env('TICKET_ROLE_STAFF_REPORT_ID'),
    player: env('TICKET_ROLE_PLAYER_ID') || env('STAFF_ROLE_ID'),
    application: env('TICKET_ROLE_APPLICATION_ID') || env('STAFF_ROLE_ID'),
  },
  boosterRole: env('BOOSTER_ROLE_ID'),
  robloxClientId: env('ROBLOX_CLIENT_ID'),
  robloxClientSecret: env('ROBLOX_CLIENT_SECRET'),
  // The public address of this bot's web server. Railway fills RAILWAY_PUBLIC_DOMAIN in once you generate a domain.
  publicUrl: (env('PUBLIC_URL') || (env('RAILWAY_PUBLIC_DOMAIN') ? `https://${env('RAILWAY_PUBLIC_DOMAIN')}` : '') || '').replace(/\/$/, '') || null,
  countingChannel: env('COUNTING_CHANNEL_ID'),
  deleteLogChannel: env('DELETE_LOG_CHANNEL_ID'),
  countingEmoji: env('COUNTING_EMOJI'),
  unverifiedRole: env('UNVERIFIED_ROLE_ID'),
  verifiedRole: env('VERIFIED_ROLE_ID'),
  welcomeChannel: env('WELCOME_CHANNEL_ID'),
  infoChannel: env('INFO_CHANNEL_ID'),
  aboutChannel: env('ABOUT_CHANNEL_ID') || env('INFO_CHANNEL_ID'),
  supportChannel: env('SUPPORT_CHANNEL_ID'),
  sessionChannel: env('SESSION_CHANNEL_ID'),
  robloxGroup: env('ROBLOX_GROUP_URL'),
  partnerGuildId: env('PARTNER_GUILD_ID'),
  partnerStaffRole: env('PARTNER_STAFF_ROLE_ID'),
  promoLogs: { [env('GUILD_ID')]: env('PROMO_LOG_CHANNEL_ID'), [env('PARTNER_GUILD_ID')]: env('PARTNER_PROMO_LOG_CHANNEL_ID') },
  roleSync,
  ssuRole: env('SSU_PING_ROLE_ID'),
  pgSsl: env('PGSSL') === 'true',
  port: Number(env('PORT')) || 3000,
};
