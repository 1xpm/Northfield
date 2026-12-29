const crypto = require('crypto');
const config = require('./config');
const db = require('./db');
const { isStaff, whisper } = require('./ui');

const NAME_RE = /^[A-Za-z0-9_]{3,20}$/;
const validName = (name) => NAME_RE.test(name);

async function call(url, options) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(8000) });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`Roblox answered with HTTP ${res.status}`);
  return res.json();
}

// Returns { id, name } for a username, or null if there is no such user.
async function findByUsername(name) {
  const body = await call('https://users.roblox.com/v1/usernames/users', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ usernames: [name], excludeBannedUsers: true }),
  });
  const user = body?.data?.[0];
  return user ? { id: user.id, name: user.name } : null;
}

// Returns { id, name, description } for a Roblox user ID, or null.
async function getProfile(id) {
  const user = await call(`https://users.roblox.com/v1/users/${encodeURIComponent(id)}`);
  return user ? { id: user.id, name: user.name, description: user.description ?? '' } : null;
}

const profileUrl = (id) => `https://www.roblox.com/users/${id}/profile`;

// ---------- Sign in with Roblox (OAuth 2.0 with PKCE) ----------
const redirectUri = () => `${config.publicUrl}/roblox/callback`;
const oauthEnabled = () => Boolean(config.robloxClientId && config.robloxClientSecret && config.publicUrl);

const pkcePair = () => {
  const verifier = crypto.randomBytes(48).toString('base64url');
  return { verifier, challenge: crypto.createHash('sha256').update(verifier).digest('base64url') };
};

function authorizeUrl(state, challenge) {
  const params = new URLSearchParams({
    client_id: config.robloxClientId, redirect_uri: redirectUri(), scope: 'openid profile', response_type: 'code',
    state, code_challenge: challenge, code_challenge_method: 'S256',
  });
  return `https://apis.roblox.com/oauth/v1/authorize?${params}`;
}

async function oauthCall(url, options) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`Roblox answered with HTTP ${res.status}`);
  return res.json();
}

// Trades the one-time code for the signed-in Roblox account: { id, name }.
async function accountFromCode(code, verifier) {
  const token = await oauthCall('https://apis.roblox.com/oauth/v1/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code', code, code_verifier: verifier,
      client_id: config.robloxClientId, client_secret: config.robloxClientSecret,
    }),
  });
  const info = await oauthCall('https://apis.roblox.com/oauth/v1/userinfo', {
    headers: { authorization: `Bearer ${token.access_token}` },
  });
  if (!info.sub) throw new Error('Roblox did not return an account');
  return { id: info.sub, name: info.preferred_username || info.nickname || info.name };
}

// /roblox lookup and /roblox unlink
async function command(i) {
  if (!isStaff(i)) return i.reply(whisper('Only staff can use this command.'));
  const user = i.options.getUser('user', true);
  const [link] = await db.query('SELECT * FROM roblox_links WHERE discord_id=$1', [user.id]);
  if (i.options.getSubcommand() === 'lookup') {
    return i.reply(whisper(link
      ? `${user} is linked to **${link.roblox_name}** (ID ${link.roblox_id}): ${profileUrl(link.roblox_id)}`
      : `${user} has not verified with Roblox.`));
  }
  await db.query('DELETE FROM roblox_pending WHERE discord_id=$1', [user.id]);
  if (!link) return i.reply(whisper(`${user} has no Roblox link to remove.`));
  await db.query('DELETE FROM roblox_links WHERE discord_id=$1', [user.id]);
  return i.reply(whisper(`Removed the link between ${user} and **${link.roblox_name}**. They can verify again with a different account. Their roles were not changed.`));
}

module.exports = { oauthEnabled, pkcePair, authorizeUrl, accountFromCode, validName, findByUsername, getProfile, profileUrl, command };
