const db = require('./db');
const config = require('./config');
const { isStaff, whisper } = require('./ui');
const { kit, greyButton, bar } = require('./sessionkit');

const STATUS = { open: 'Open', passed: 'Passed', ended: 'Closed' };

// The session vote panel. Pass ping: true on the first post so the session role is mentioned.
async function view(id, { ping = false } = {}) {
  const [poll] = await db.query('SELECT * FROM ssu_polls WHERE id=$1', [id]);
  const votes = await db.query('SELECT user_id, attending FROM ssu_votes WHERE poll_id=$1 ORDER BY user_id', [id]);
  const yes = votes.filter((v) => v.attending);
  const open = poll.status === 'open';
  const shown = yes.slice(0, 15).map((v) => `<@${v.user_id}>`).join(', ');
  const more = yes.length > 15 ? ` and ${yes.length - 15} more` : '';
  const heading = { open: 'Session Vote', passed: 'Session Vote Passed', ended: 'Session Vote Closed' }[poll.status];
  const about = {
    open: `Staff are gauging interest in hosting a session at **${config.serverName}**. Vote below if you plan to attend. A session is hosted once enough members have voted.`,
    passed: 'The vote has passed. Attendees should get ready, as the session will start shortly.',
    ended: 'This vote has been closed by the host or staff.',
  }[poll.status];

  const k = kit();
  k.banner('vote-banner.png');
  if (ping && config.ssuRole) k.text(`<@&${config.ssuRole}>`);
  k.text(`## ${heading}`, about).line()
    .text(
      `**Host**  <@${poll.host_id}>`,
      `**Status**  ${STATUS[poll.status]}`,
      `**Votes needed**  ${poll.needed}`,
      `**Progress**  ${bar(yes.length, poll.needed)}  ${yes.length}/${poll.needed}`,
    ).line()
    .text(`**Attending (${yes.length})**`, yes.length ? `${shown}${more}` : 'No one has voted yet.',
      `-# Not attending: ${votes.length - yes.length}`)
    .line()
    .buttons([
      greyButton(`ssu:yes:${id}`, 'I Will Attend', !open),
      greyButton(`ssu:no:${id}`, 'Not Attending', !open),
      greyButton(`ssu:end:${id}`, 'End Vote', !open),
    ])
    .text(`-# ${config.serverName} | Vote ID: ${id}`);
  return k.payload(ping && config.ssuRole ? { allowedMentions: { roles: [config.ssuRole] } } : {});
}

async function start(i) {
  const needed = i.options.getInteger('votes') ?? 5;
  const [{ id }] = await db.query('INSERT INTO ssu_polls (host_id, needed) VALUES ($1,$2) RETURNING id', [i.user.id, needed]);
  await i.reply(await view(id, { ping: true }));
}

async function button(i, action, id) {
  const [poll] = await db.query('SELECT * FROM ssu_polls WHERE id=$1', [id]);
  if (!poll || poll.status !== 'open') return i.reply(whisper('This vote is closed.'));
  if (action === 'end') {
    if (i.user.id !== poll.host_id && !isStaff(i)) return i.reply(whisper('Only the host or staff can end this vote.'));
    await db.query("UPDATE ssu_polls SET status='ended' WHERE id=$1 AND status='open'", [id]);
    return i.update({ ...(await view(id)), attachments: [] });
  }
  await db.query(
    `INSERT INTO ssu_votes (poll_id, user_id, attending) VALUES ($1,$2,$3)
     ON CONFLICT (poll_id, user_id) DO UPDATE SET attending = EXCLUDED.attending`,
    [id, i.user.id, action === 'yes'],
  );
  // Atomic update, so only one click can announce the result.
  const [passed] = await db.query(
    `UPDATE ssu_polls SET status='passed' WHERE id=$1 AND status='open'
     AND (SELECT count(*) FROM ssu_votes WHERE poll_id=$1 AND attending) >= needed RETURNING id`,
    [id],
  );
  await i.update({ ...(await view(id)), attachments: [] });
  if (passed) {
    const voters = await db.query('SELECT user_id FROM ssu_votes WHERE poll_id=$1 AND attending', [id]);
    const users = voters.slice(0, 80).map((v) => v.user_id);
    await i.followUp({
      content: `The vote has passed and a session will begin shortly. Attendees, please get ready: ${users.map((u) => `<@${u}>`).join(' ')}`,
      allowedMentions: { users },
    });
  }
}

module.exports = { start, button };
