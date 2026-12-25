const theme = require('./theme');
const tickets = require('./tickets');
const session = require('./session');
const verification = require('./verification');
const rules = require('./rules');
const { whisper } = require('./ui');

// /embedcolor: one colour for every embed, panel, giveaway and poll.
async function run(i) {
  await i.deferReply(whisper());
  const input = i.options.getString('hex');
  if (!input) {
    return i.editReply(`The embed colour is **${theme.toHex()}**. Use /embedcolor hex:#RRGGBB to change it, or hex:default for ${theme.toHex(theme.DEFAULT)}.`);
  }
  const value = input.trim().toLowerCase() === 'default' ? theme.DEFAULT : theme.parse(input);
  if (value === null) return i.editReply('That is not a hex code. Use six characters, for example #565eab.');

  await theme.set(value);
  const jobs = [
    tickets.refresh(i.client), session.refresh(i.client), verification.refresh(i.client), rules.refresh(i.client),
    i.client.giveaways ? i.client.giveaways.refresh() : 0,
  ];
  const results = await Promise.allSettled(jobs);
  const updated = results.reduce((n, r) => n + (r.status === 'fulfilled' ? Number(r.value) || 0 : 0), 0);
  results.filter((r) => r.status === 'rejected').forEach((r) => console.error('Colour refresh failed:', r.reason?.message));
  await i.editReply(`The embed colour is now **${theme.toHex()}**. ${updated} existing panels, giveaways and polls were updated. Everything new uses it automatically.`);
}

module.exports = { run };
