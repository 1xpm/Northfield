const db = require('./db');

const DEFAULT = 0x565eab;
let current = DEFAULT;

const color = () => current;
const toHex = (n = current) => `#${n.toString(16).padStart(6, '0')}`;

// "#565eab", "565eab" and "#abc" are all accepted. Returns a number, or null if it is not a hex code.
function parse(text) {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(text ?? '').trim());
  if (!m) return null;
  const hex = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return parseInt(hex, 16);
}

async function load() {
  try {
    const [row] = await db.query("SELECT value FROM settings WHERE key='embed_color'");
    const saved = row ? parse(row.value) : null;
    if (saved !== null) current = saved;
  } catch (e) {
    console.error('Could not load the embed colour:', e.message);
  }
}

async function set(value) {
  current = value;
  await db.query(
    "INSERT INTO settings (key, value) VALUES ('embed_color', $1) ON CONFLICT (key) DO UPDATE SET value=$1", [toHex(value)]);
}

module.exports = { DEFAULT, color, toHex, parse, load, set };
