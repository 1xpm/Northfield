const db = require('./db');

// Remembers where each panel was posted, so it can be refreshed later.
async function remember(name, message) {
  await db.query(
    `INSERT INTO panels (name, channel_id, message_id, posted_at) VALUES ($1,$2,$3, now())
     ON CONFLICT (name) DO UPDATE SET channel_id=$2, message_id=$3, posted_at=now()`,
    [name, message.channelId, message.id]);
}

const load = async (name) => (await db.query('SELECT * FROM panels WHERE name=$1', [name]))[0] ?? null;

// Replaces the posted panel with a new payload. Returns true when the panel was updated.
async function edit(client, name, payload) {
  const saved = await load(name);
  if (!saved) return false;
  try {
    const channel = await client.channels.fetch(saved.channel_id);
    const message = await channel.messages.fetch(saved.message_id);
    await message.edit({ ...payload, attachments: [] });
    return true;
  } catch (e) {
    // 10003: channel deleted. 10008: message deleted.
    if (e.code === 10003 || e.code === 10008) await db.query('DELETE FROM panels WHERE name=$1', [name]).catch(() => {});
    else console.error(`Could not update the ${name} panel:`, e.message);
    return false;
  }
}

// Deletes a posted panel and every panel whose name starts with "<name>_", for example rules and rules_game_0.
async function discard(client, name) {
  const rows = await db.query('SELECT * FROM panels WHERE name = $1 OR name LIKE $2', [name, `${name}\\_%`]);
  for (const row of rows) {
    try {
      const channel = await client.channels.fetch(row.channel_id);
      await (await channel.messages.fetch(row.message_id)).delete();
    } catch {
      // Already deleted, or I can no longer see the channel. Nothing to clean up.
    }
    await db.query('DELETE FROM panels WHERE name=$1', [row.name]);
  }
}

module.exports = { remember, load, edit, discard };
